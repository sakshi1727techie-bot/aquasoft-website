<?php
declare(strict_types=1);

function customer_auth_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    if (headers_sent($file, $line)) {
        throw new RuntimeException("Session cannot start after output.");
    }

    ini_set("session.use_strict_mode", "1");
    ini_set("session.use_only_cookies", "1");
    ini_set("session.use_trans_sid", "0");

    $https = isset($_SERVER["HTTPS"]) && strtolower((string) $_SERVER["HTTPS"]) !== "off";
    $https = $https || (isset($_SERVER["SERVER_PORT"]) && (int) $_SERVER["SERVER_PORT"] === 443);
    session_set_cookie_params([
        "lifetime" => 0,
        "path" => "/",
        "secure" => $https,
        "httponly" => true,
        "samesite" => "Lax"
    ]);

    if (!session_start()) {
        throw new RuntimeException("Unable to start the customer session.");
    }

    if (isset($_SESSION["customer_id"])) {
        $now = time();
        $authenticatedAt = $_SESSION["customer_authenticated_at"] ?? null;
        $lastActivityAt = $_SESSION["customer_last_activity_at"] ?? null;
        if (
            !is_int($authenticatedAt)
            || !is_int($lastActivityAt)
            || $now - $lastActivityAt > 1800
            || $now - $authenticatedAt > 43200
        ) {
            $_SESSION = [];
            if (!session_regenerate_id(true)) {
                throw new RuntimeException("Unable to expire the customer session.");
            }
        } else {
            $_SESSION["customer_last_activity_at"] = $now;
        }
    }
}

function customer_auth_json_response(int $status, array $payload): void
{
    http_response_code($status);
    header("Content-Type: application/json; charset=UTF-8");
    header("Cache-Control: no-store, private");
    header("X-Content-Type-Options: nosniff");
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function customer_auth_csrf_token(): string
{
    if (!isset($_SESSION["customer_csrf_token"]) || !is_string($_SESSION["customer_csrf_token"])) {
        $_SESSION["customer_csrf_token"] = bin2hex(random_bytes(32));
    }
    return $_SESSION["customer_csrf_token"];
}

function customer_auth_require_csrf(): void
{
    $provided = $_SERVER["HTTP_X_CSRF_TOKEN"] ?? "";
    $expected = $_SESSION["customer_csrf_token"] ?? "";

    if (!is_string($provided) || !is_string($expected) || $expected === "" || !hash_equals($expected, $provided)) {
        customer_auth_json_response(403, [
            "success" => false,
            "message" => "Your session has expired. Refresh the page and try again."
        ]);
    }
}

function customer_auth_request_data(): array
{
    $contentType = $_SERVER["CONTENT_TYPE"] ?? "";
    if (stripos($contentType, "application/json") !== 0) {
        customer_auth_json_response(415, [
            "success" => false,
            "message" => "Send the request as JSON."
        ]);
    }

    $raw = file_get_contents("php://input");
    if (!is_string($raw) || $raw === "") {
        customer_auth_json_response(400, [
            "success" => false,
            "message" => "Request data is required."
        ]);
    }

    try {
        $decoded = json_decode($raw, false, 32, JSON_THROW_ON_ERROR);
    } catch (JsonException $error) {
        customer_auth_json_response(400, [
            "success" => false,
            "message" => "Request data is invalid."
        ]);
    }

    if (!$decoded instanceof stdClass) {
        customer_auth_json_response(400, [
            "success" => false,
            "message" => "Request data must be a JSON object."
        ]);
    }

    return get_object_vars($decoded);
}

function customer_auth_string(array $data, string $key, bool $trim = true): string
{
    $value = $data[$key] ?? "";
    if (!is_string($value)) {
        throw new InvalidArgumentException("Invalid " . $key . " value.");
    }
    return $trim ? trim($value) : $value;
}

function customer_auth_text_length(string $value): int
{
    $count = preg_match_all("/./us", $value, $matches);
    if ($count === false) {
        throw new InvalidArgumentException("Text must be valid UTF-8.");
    }
    return $count;
}

function customer_auth_validate_text(string $value, string $label, int $maxLength): string
{
    if ($value === "" || customer_auth_text_length($value) > $maxLength || preg_match("/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u", $value)) {
        throw new InvalidArgumentException("Enter a valid " . $label . ".");
    }
    return $value;
}

function customer_auth_normalize_phone(string $value): string
{
    $compact = preg_replace("/[\s().-]+/u", "", trim($value));
    if (!is_string($compact) || $compact === "") {
        throw new InvalidArgumentException("Enter a valid mobile number.");
    }

    if (preg_match("/^[6-9][0-9]{9}$/D", $compact)) {
        $compact = "+91" . $compact;
    } elseif (preg_match("/^[1-9][0-9]{9,14}$/D", $compact)) {
        $compact = "+" . $compact;
    }

    if (!preg_match("/^\+[1-9][0-9]{7,14}$/D", $compact)) {
        throw new InvalidArgumentException("Enter a valid mobile number with country code.");
    }

    return $compact;
}

function customer_auth_validate_password(string $password, bool $forSignup): string
{
    $length = customer_auth_text_length($password);
    if (($forSignup && $length < 12) || $password === "" || strlen($password) > 72) {
        throw new InvalidArgumentException($forSignup
            ? "Use a password of at least 12 characters and no more than 72 bytes."
            : "Enter a valid password.");
    }
    return $password;
}

function customer_auth_current_customer(PDO $pdo): ?array
{
    $customerId = $_SESSION["customer_id"] ?? null;
    if (!is_int($customerId) || $customerId < 1) {
        return null;
    }

    $statement = $pdo->prepare(
        "SELECT id, name, phone
         FROM customers
         WHERE id = :id AND status = 'active'
         LIMIT 1"
    );
    $statement->execute([":id" => $customerId]);
    $customer = $statement->fetch();

    if (!is_array($customer)) {
        unset($_SESSION["customer_id"], $_SESSION["customer_authenticated_at"]);
        session_regenerate_id(true);
        return null;
    }

    return [
        "name" => (string) $customer["name"],
        "phone" => (string) $customer["phone"]
    ];
}

function customer_auth_rate_limit(string $phone, string $action): ?int
{
    if (!in_array($action, ["check", "failure", "success"], true)) {
        throw new InvalidArgumentException("Invalid rate-limit action.");
    }

    $directory = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR)
        . DIRECTORY_SEPARATOR . "aquasoft_customer_auth";
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException("Unable to initialize login rate limiting.");
    }
    if (is_link($directory) || !is_writable($directory)) {
        throw new RuntimeException("Login rate-limit storage is unavailable.");
    }

    $path = $directory . DIRECTORY_SEPARATOR . "login-attempts.json";
    $handle = fopen($path, "c+");
    if ($handle === false) {
        throw new RuntimeException("Unable to open login rate-limit storage.");
    }

    if (!flock($handle, LOCK_EX)) {
        fclose($handle);
        throw new RuntimeException("Unable to lock login rate-limit storage.");
    }

    try {
        rewind($handle);
        $contents = stream_get_contents($handle);
        if (!is_string($contents)) {
            throw new RuntimeException("Unable to read login rate-limit storage.");
        }

        try {
            $attempts = $contents === "" ? [] : json_decode($contents, true, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException $error) {
            throw new RuntimeException("Login rate-limit storage is invalid.");
        }
        if (!is_array($attempts)) {
            throw new RuntimeException("Login rate-limit storage is invalid.");
        }

        $now = time();
        $window = 900;
        foreach ($attempts as $key => $times) {
            if (!is_array($times)) {
                unset($attempts[$key]);
                continue;
            }
            $attempts[$key] = array_values(array_filter(
                $times,
                static fn($time): bool => is_int($time) && $time > $now - $window
            ));
            if ($attempts[$key] === []) {
                unset($attempts[$key]);
            }
        }

        $remoteAddress = $_SERVER["REMOTE_ADDR"] ?? "unknown";
        if (!is_string($remoteAddress) || filter_var($remoteAddress, FILTER_VALIDATE_IP) === false) {
            $remoteAddress = "unknown";
        }
        $ipKey = hash("sha256", "ip:" . $remoteAddress);
        $phoneKey = hash("sha256", "phone:" . $phone);
        $retryAfter = null;

        if ($action === "check") {
            foreach ([[$phoneKey, 10], [$ipKey, 30]] as [$key, $maximum]) {
                $bucket = $attempts[$key] ?? [];
                if (count($bucket) >= $maximum) {
                    $remaining = max(1, min($bucket) + $window - $now);
                    $retryAfter = max($retryAfter ?? 0, $remaining);
                }
            }
        } elseif ($action === "failure") {
            $attempts[$phoneKey][] = $now;
            $attempts[$ipKey][] = $now;
        } else {
            unset($attempts[$phoneKey]);
        }

        if (count($attempts) > 20000) {
            throw new RuntimeException("Login rate-limit storage reached its capacity.");
        }

        $encoded = json_encode($attempts, JSON_THROW_ON_ERROR);
        rewind($handle);
        if (!ftruncate($handle, 0)) {
            throw new RuntimeException("Unable to save login rate-limit state.");
        }
        $written = fwrite($handle, $encoded);
        if ($written !== strlen($encoded) || !fflush($handle)) {
            throw new RuntimeException("Unable to save login rate-limit state.");
        }

        return $retryAfter;
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}
