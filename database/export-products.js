
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const shopFile = path.join(
    __dirname,
    "../shop_all_aquasoft_enterprises/code.html"
);

const detailsFile = path.join(
    __dirname,
    "../product_details_aquasoft_enterprises/code.html"
);

function extractProducts(filePath) {
    if (!fs.existsSync(filePath)) {
        throw new Error("File not found: " + filePath);
    }

    const html = fs.readFileSync(filePath, "utf8");

    const match = html.match(
        /const\s+PRODUCTS\s*=\s*(\[[\s\S]*?\])\s*;/
    );

    if (!match) {
        throw new Error("PRODUCTS array not found: " + filePath);
    }

    return vm.runInNewContext("(" + match[1] + ")");
}

function checkImage(imagePath, sourceFile) {
    const decodedPath = decodeURIComponent(imagePath);
    const absolutePath = path.resolve(
        path.dirname(sourceFile),
        decodedPath
    );

    return fs.existsSync(absolutePath);
}

try {
    const shopProducts = extractProducts(shopFile);
    const detailProducts = extractProducts(detailsFile);

    if (shopProducts.length !== 25 || detailProducts.length !== 25) {
        throw new Error(
            `Expected 25 products in each file. Shop: ${shopProducts.length}, Details: ${detailProducts.length}`
        );
    }

    const detailsMap = new Map(
        detailProducts.map(product => [product.id, product])
    );

    const shopIds = new Set();
    const missingProducts = [];
    const missingImages = [];

    const products = shopProducts.map(shop => {
        if (shopIds.has(shop.id)) {
            throw new Error("Duplicate product ID: " + shop.id);
        }

        shopIds.add(shop.id);

        const details = detailsMap.get(shop.id);

        if (!details) {
            missingProducts.push(shop.id);
            return null;
        }

        if (shop.name !== details.name) {
            throw new Error("Product name mismatch: " + shop.id);
        }

        if (
            shop.price !== details.price ||
            shop.mrp !== details.mrp ||
            shop.rating !== details.rating ||
            shop.reviews !== details.reviews
        ) {
            throw new Error("Product details mismatch: " + shop.id);
        }

        const allImages = [...new Set([
            shop.image,
            ...(details.gallery || [])
        ])];

        for (const image of allImages) {
            if (!checkImage(image, shopFile)) {
                missingImages.push({
                    product: shop.id,
                    image
                });
            }
        }

        return {
            product_code: shop.id,
            name: shop.name,
            category: shop.category,
            subcategory: shop.subcategory,
            price: shop.price,
            mrp: shop.mrp,
            rating: shop.rating,
            reviews_count: shop.reviews,
            newest_rank: shop.newest,
            badge: details.badge,
            description: details.desc,
            specifications: {
                cap: details.cap,
                tds: details.tds,
                mount_type: details.mount,
                stages: details.stages,
                power: details.power,
                material: details.material
            },
            primary_image: shop.image,
            gallery_images: allImages
        };
    });

    if (missingProducts.length > 0) {
        throw new Error(
            "Missing product details: " + missingProducts.join(", ")
        );
    }

    if (missingImages.length > 0) {
        console.log("\nMissing image files:");

        missingImages.forEach(item => {
            console.log(item.product + " -> " + item.image);
        });

        throw new Error(
            missingImages.length + " image file(s) need verification."
        );
    }

    const outputFile = path.join(
        __dirname,
        "products-export.json"
    );

    fs.writeFileSync(
        outputFile,
        JSON.stringify(products, null, 2),
        "utf8"
    );

    console.log("\nSUCCESS: Product data exported!");
    console.log("Total products:", products.length);
    console.log(
        "Total gallery images:",
        products.reduce(
            (total, product) => total + product.gallery_images.length,
            0
        )
    );
    console.log("Missing products: 0");
    console.log("Missing images: 0");
    console.log("Output:", outputFile);

} catch (error) {
    console.error("\nEXPORT FAILED:", error.message);
    process.exitCode = 1;
}
