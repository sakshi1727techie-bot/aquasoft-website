
<?php
require_once __DIR__ . "/../config/db.php";

header("Content-Type: application/json; charset=UTF-8");

try {
    $sql = "
        SELECT
            p.id,
            p.product_code,
            p.name,
            p.slug,
            p.category_id,
            p.subcategory,
            p.description,
            p.badge,
            p.price,
            p.mrp,
            p.rating,
            p.reviews_count,
            p.is_new,
            p.newest_rank,
            p.cap,
            p.tds,
            p.mount_type,
            p.stages,
            p.power,
            p.material,
            p.status,
            (
                SELECT pi.image_path
                FROM product_images pi
                WHERE pi.product_id = p.id
                  AND pi.is_primary = 1
                ORDER BY pi.sort_order ASC
                LIMIT 1
            ) AS image,
            (
                SELECT COALESCE(SUM(i.stock_quantity), 0)
                FROM inventory i
                WHERE i.product_id = p.id
            ) AS stock_quantity
        FROM products p
        WHERE p.status = 'active'
        ORDER BY p.newest_rank ASC, p.id ASC
    ";

    $stmt = $pdo->query($sql);
    $products = $stmt->fetchAll();

    foreach ($products as &$product) {
        $product["id"] = (int) $product["id"];
        $product["category_id"] = (int) $product["category_id"];
        $product["price"] = (float) $product["price"];
        $product["mrp"] = (float) $product["mrp"];
        $product["rating"] = (float) $product["rating"];
        $product["reviews_count"] = (int) $product["reviews_count"];
        $product["is_new"] = (bool) $product["is_new"];
        $product["newest_rank"] = (int) $product["newest_rank"];
        $product["stock_quantity"] = (int) $product["stock_quantity"];

        $product["specifications"] = [
            "cap" => $product["cap"],
            "tds" => $product["tds"],
            "mount_type" => $product["mount_type"],
            "stages" => $product["stages"],
            "power" => $product["power"],
            "material" => $product["material"]
        ];

        unset(
            $product["cap"],
            $product["tds"],
            $product["mount_type"],
            $product["stages"],
            $product["power"],
            $product["material"]
        );
    }
    unset($product);

    echo json_encode([
        "success" => true,
        "total" => count($products),
        "products" => $products
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

} catch (Throwable $e) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Unable to fetch products."
    ]);
}
