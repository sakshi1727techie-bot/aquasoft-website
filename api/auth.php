<?php
declare(strict_types=1);

require_once __DIR__ . "/../includes/customer-auth.php";

ini_set("display_errors", "0");
try {
    customer_auth_start_session();
} catch (RuntimeException $error) {
    error_log("Customer session initialization failed: " . $error->getMessage());
    customer_auth_json_response(503, [
        "success" => false,
        "message" => "Account service is temporarily unavailable."
    ]);
}
header("Cache-Control: no-store, private");
header("X-Content-Type-Options: nosniff");

require_once __DIR__ . "/../config/db.php";

if (!$pdo instanceof PDO) {
    customer_auth_json_response(500, [
        "success" => false,
        "message" => "Account service is temporarily unavailable."
    ]);
}

$method = $_SERVER["REQUEST_METHOD"] ?? "";

if ($method === "GET") {
    try {
        $customer = customer_auth_current_customer($pdo);
        customer_auth_json_response(200, [
            "success" => true,
            "authenticated" => $customer !== null,
            "customer" => $customer,
            "csrf_token" => customer_auth_csrf_token()
        ]);
    } catch (PDOException $error) {
        error_log("Customer session lookup failed: " . $error->getCode());
        customer_auth_json_response(500, [
            "success" => false,
            "message" => "Account service is temporarily unavailable."
        ]);
    }
}

if ($method !== "POST") {
    header("Allow: GET, POST");
    customer_auth_json_response(405, [
        "success" => false,
        "message" => "Method not allowed."
    ]);
}

try {
    $data = customer_auth_request_data();
    customer_auth_require_csrf();
    $action = customer_auth_string($data, "action");

    if ($action === "logout") {
        $_SESSION = [];
        if (!session_regenerate_id(true)) {
            throw new RuntimeException("Unable to rotate the customer session.");
        }
        $token = bin2hex(random_bytes(32));
        $_SESSION["customer_csrf_token"] = $token;
        customer_auth_json_response(200, [
            "success" => true,
            "authenticated" => false,
            "csrf_token" => $token,
            "message" => "You have been signed out."
        ]);
    }

    if ($action === "login") {
        $phone = customer_auth_normalize_phone(customer_auth_string($data, "phone"));
        $password = customer_auth_validate_password(customer_auth_string($data, "password", false), false);
        $retryAfter = customer_auth_rate_limit($phone, "check");
        if ($retryAfter !== null) {
            header("Retry-After: " . $retryAfter);
            customer_auth_json_response(429, [
                "success" => false,
                "message" => "Too many login attempts. Please wait before trying again."
            ]);
        }

        static $dummyPasswordHash = null;
        if ($dummyPasswordHash === null) {
            $dummyPasswordHash = password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT);
            if (!is_string($dummyPasswordHash)) {
                throw new RuntimeException("Unable to initialize password verification.");
            }
        }

        $statement = $pdo->prepare(
            "SELECT id, name, phone, password_hash, status
             FROM customers
             WHERE phone = :phone
             LIMIT 1"
        );
        $statement->execute([":phone" => $phone]);
        $record = $statement->fetch();
        $hash = is_array($record) ? (string) $record["password_hash"] : $dummyPasswordHash;
        $passwordMatches = password_verify($password, $hash);

        if (!is_array($record) || !$passwordMatches || $record["status"] !== "active") {
            customer_auth_rate_limit($phone, "failure");
            customer_auth_json_response(401, [
                "success" => false,
                "message" => "The mobile number or password is incorrect."
            ]);
        }

        customer_auth_rate_limit($phone, "success");
        if (!session_regenerate_id(true)) {
            throw new RuntimeException("Unable to rotate the customer session.");
        }
        $_SESSION = [
            "customer_id" => (int) $record["id"],
            "customer_authenticated_at" => time(),
            "customer_last_activity_at" => time(),
            "customer_csrf_token" => bin2hex(random_bytes(32))
        ];

        customer_auth_json_response(200, [
            "success" => true,
            "authenticated" => true,
            "customer" => [
                "name" => (string) $record["name"],
                "phone" => (string) $record["phone"]
            ],
            "csrf_token" => $_SESSION["customer_csrf_token"]
        ]);
    }

    if ($action === "signup") {
        $name = customer_auth_validate_text(customer_auth_string($data, "name"), "full name", 120);
        $phone = customer_auth_normalize_phone(customer_auth_string($data, "phone"));
        $password = customer_auth_validate_password(customer_auth_string($data, "password", false), true);
        $confirmPassword = customer_auth_string($data, "confirm_password", false);
        if (!hash_equals($password, $confirmPassword)) {
            throw new InvalidArgumentException("The passwords do not match.");
        }

        $emailValue = $data["email"] ?? "";
        if (!is_string($emailValue)) {
            throw new InvalidArgumentException("Enter a valid email address.");
        }
        $emailValue = trim($emailValue);
        $email = null;
        if ($emailValue !== "") {
            if (strlen($emailValue) > 150 || filter_var($emailValue, FILTER_VALIDATE_EMAIL) === false) {
                throw new InvalidArgumentException("Enter a valid email address.");
            }
            $email = $emailValue;
        }

        $address = customer_auth_validate_text(customer_auth_string($data, "address_line"), "delivery address", 255);
        $city = customer_auth_validate_text(customer_auth_string($data, "city"), "city", 100);
        $state = customer_auth_validate_text(customer_auth_string($data, "state"), "state", 100);
        $pincode = customer_auth_string($data, "pincode");
        if (!preg_match("/^[0-9]{6}$/D", $pincode)) {
            throw new InvalidArgumentException("Enter a valid 6-digit PIN code.");
        }

        $duplicateCheck = $pdo->prepare(
            "SELECT id
             FROM customers
             WHERE phone = :phone
                OR (:email_check IS NOT NULL AND email = :email_value)
             LIMIT 1"
        );
        $duplicateCheck->execute([
            ":phone" => $phone,
            ":email_check" => $email,
            ":email_value" => $email
        ]);
        if ($duplicateCheck->fetchColumn() !== false) {
            customer_auth_json_response(409, [
                "success" => false,
                "message" => "Unable to create an account with those details. Check them or sign in if you already have an account."
            ]);
        }

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        if (!is_string($passwordHash)) {
            throw new RuntimeException("Unable to secure the password.");
        }

        try {
            $pdo->beginTransaction();
            $insertCustomer = $pdo->prepare(
                "INSERT INTO customers (name, email, phone, password_hash, status)
                 VALUES (:name, :email, :phone, :password_hash, 'active')"
            );
            $insertCustomer->execute([
                ":name" => $name,
                ":email" => $email,
                ":phone" => $phone,
                ":password_hash" => $passwordHash
            ]);
            $customerId = (int) $pdo->lastInsertId();

            $insertAddress = $pdo->prepare(
                "INSERT INTO customer_addresses
                    (customer_id, address_line, city, state, pincode, is_default)
                 VALUES
                    (:customer_id, :address_line, :city, :state, :pincode, 1)"
            );
            $insertAddress->execute([
                ":customer_id" => $customerId,
                ":address_line" => $address,
                ":city" => $city,
                ":state" => $state,
                ":pincode" => $pincode
            ]);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }

        if (!session_regenerate_id(true)) {
            throw new RuntimeException("Unable to rotate the customer session.");
        }
        $_SESSION = [
            "customer_id" => $customerId,
            "customer_authenticated_at" => time(),
            "customer_last_activity_at" => time(),
            "customer_csrf_token" => bin2hex(random_bytes(32))
        ];

        customer_auth_json_response(201, [
            "success" => true,
            "authenticated" => true,
            "customer" => [
                "name" => $name,
                "phone" => $phone
            ],
            "csrf_token" => $_SESSION["customer_csrf_token"]
        ]);
    }

    customer_auth_json_response(400, [
        "success" => false,
        "message" => "Unsupported account action."
    ]);
} catch (InvalidArgumentException $error) {
    customer_auth_json_response(422, [
        "success" => false,
        "message" => $error->getMessage()
    ]);
} catch (PDOException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($error->getCode() === "23000") {
        customer_auth_json_response(409, [
            "success" => false,
            "message" => "Unable to create an account with those details. Check them or sign in if you already have an account."
        ]);
    }
    error_log("Customer authentication database error: " . $error->getCode());
    customer_auth_json_response(500, [
        "success" => false,
        "message" => "Account service is temporarily unavailable."
    ]);
} catch (RuntimeException $error) {
    error_log("Customer authentication service error: " . $error->getMessage());
    customer_auth_json_response(503, [
        "success" => false,
        "message" => "Account service is temporarily unavailable."
    ]);
}
