
<?php
require_once __DIR__ . "/../config/db.php";

$jsonFile = __DIR__ . "/products-export.json";

if (!file_exists($jsonFile)) {
    die("ERROR: products-export.json file not found.");
}

$products = json_decode(file_get_contents($jsonFile), true);

if (!is_array($products) || count($products) !== 25) {
    die("ERROR: Product JSON invalid or does not contain exactly 25 products.");
}

try {
    $pdo->beginTransaction();

    // Prevent duplicate imports
    $count = (int) $pdo->query("SELECT COUNT(*) FROM products")->fetchColumn();

    if ($count > 0) {
        throw new Exception("Products table is not empty. Import stopped to prevent duplicates.");
    }

    // Load main category IDs
    $categoryRows = $pdo->query(
        "SELECT id, slug FROM categories WHERE parent_id IS NULL"
    )->fetchAll();

    $categoryMap = [];

    foreach ($categoryRows as $row) {
        $categoryMap[$row["slug"]] = (int) $row["id"];
    }

    $requiredCategories = [
        "home-purifiers",
        "commercial-ro",
        "filters-parts",
        "water-treatment",
        "accessories"
    ];

    foreach ($requiredCategories as $slug) {
        if (!isset($categoryMap[$slug])) {
            throw new Exception("Missing category: " . $slug);
        }
    }

    $productSql = "INSERT INTO products (
        product_code, name, slug, category_id, subcategory,
        description, badge, price, mrp, rating, reviews_count,
        is_new, newest_rank, cap, tds, mount_type, stages,
        power, material, status
    ) VALUES (
        :product_code, :name, :slug, :category_id, :subcategory,
        :description, :badge, :price, :mrp, :rating, :reviews_count,
        :is_new, :newest_rank, :cap, :tds, :mount_type, :stages,
        :power, :material, 'active'
    )";

    $productStmt = $pdo->prepare($productSql);

    $imageStmt = $pdo->prepare(
        "INSERT INTO product_images
        (product_id, image_path, is_primary, sort_order)
        VALUES (:product_id, :image_path, :is_primary, :sort_order)"
    );

    $inventoryStmt = $pdo->prepare(
        "INSERT INTO inventory
        (product_id, stock_quantity, low_stock_limit)
        VALUES (:product_id, 0, 5)"
    );

    $slugCounts = [];
    $totalImages = 0;

    foreach ($products as $product) {
        $code = $product["product_code"];
        $slug = strtolower(trim($product["name"]));
        $slug = preg_replace('/[^a-z0-9]+/', '-', $slug);
        $slug = trim($slug, "-");

        if (isset($slugCounts[$slug])) {
            $slugCounts[$slug]++;
            $slug .= "-" . $slugCounts[$slug];
        } else {
            $slugCounts[$slug] = 1;
        }

        $categorySlug = $product["category"];

        if (!isset($categoryMap[$categorySlug])) {
            throw new Exception("Unknown category for product: " . $code);
        }

        $specs = $product["specifications"] ?? [];

        $productStmt->execute([
            ":product_code" => $code,
            ":name" => $product["name"],
            ":slug" => $slug,
            ":category_id" => $categoryMap[$categorySlug],
            ":subcategory" => $product["subcategory"],
            ":description" => $product["description"],
            ":badge" => $product["badge"],
            ":price" => $product["price"],
            ":mrp" => $product["mrp"],
            ":rating" => $product["rating"],
            ":reviews_count" => $product["reviews_count"],
            ":is_new" => (($product["badge"] ?? "") === "New") ? 1 : 0,
            ":newest_rank" => $product["newest_rank"],
            ":cap" => $specs["cap"] ?? null,
            ":tds" => $specs["tds"] ?? null,
            ":mount_type" => $specs["mount_type"] ?? null,
            ":stages" => $specs["stages"] ?? null,
            ":power" => $specs["power"] ?? null,
            ":material" => $specs["material"] ?? null
        ]);

        $productId = (int) $pdo->lastInsertId();

        $images = $product["gallery_images"] ?? [];

        if (empty($images)) {
            $images = [$product["primary_image"]];
        }

        $primaryPath = ltrim($product["primary_image"], "./");

        foreach ($images as $index => $imagePath) {
            // Convert source path to website-root-relative path
            $normalizedPath = preg_replace('/^(\.\.\/)+/', '', $imagePath);

            $imageStmt->execute([
                ":product_id" => $productId,
                ":image_path" => $normalizedPath,
                ":is_primary" => ($imagePath === $product["primary_image"]) ? 1 : 0,
                ":sort_order" => $index + 1
            ]);

            $totalImages++;
        }

        $inventoryStmt->execute([
            ":product_id" => $productId
        ]);
    }

    $pdo->commit();

    echo "SUCCESS: Products imported successfully!<br>";
    echo "Total products: " . count($products) . "<br>";
    echo "Total gallery images: " . $totalImages . "<br>";
    echo "Initial stock: 0 for every product.";

} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    die("IMPORT FAILED: " . htmlspecialchars($e->getMessage()));
}
?>
