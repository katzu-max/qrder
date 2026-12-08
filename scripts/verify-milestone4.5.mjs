import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import assert from "assert/strict";

const db = new Database("data/qrder.db");

console.log("=== VERIFYING MILESTONE 4.5 MENU IMAGES & DATABASE INTEGRITY ===");

// 1. Check all 21 items in SQLite
const items = db.prepare("SELECT * FROM menu_items ORDER BY category_id, id").all();
console.log(`Total menu items in SQLite: ${items.length} (expected: 21)`);
assert.equal(items.length, 21, "Must have exactly 21 menu items");

// 2. Verify all image files exist on disk
for (const item of items) {
  assert.ok(item.image_path, `Item ${item.id} must have image_path set`);
  const fullPath = path.join(process.cwd(), "public", item.image_path);
  const exists = fs.existsSync(fullPath);
  assert.ok(exists, `Image file must exist on disk: ${fullPath}`);

  const stat = fs.statSync(fullPath);
  assert.ok(stat.size > 10000, `Image file ${fullPath} must be > 10KB (was ${stat.size} bytes)`);
  console.log(`  ✓ [${item.id}] ${item.name} -> ${item.image_path} (${Math.round(stat.size / 1024)} KB)`);
}

// 3. Verify Categories
const cats = db.prepare("SELECT * FROM menu_categories").all();
console.log(`Categories in SQLite: ${cats.length} (expected: 5)`);
assert.equal(cats.length, 5, "Must have 5 categories");

// 4. Verify existing orders are intact
const orders = db.prepare("SELECT * FROM orders").all();
console.log(`Orders in SQLite: ${orders.length} (must be >= 3 and intact)`);
assert.ok(orders.length >= 3, "Existing orders must be preserved");

// 5. Verify prices are intact
const burger01 = items.find(i => i.id === "burger-01");
assert.equal(burger01.price_centavos, 18500, "Double Big QRDER Burger price must be 18500 centavos");
const fries01 = items.find(i => i.id === "side-01");
assert.equal(fries01.price_centavos, 6500, "Large fries price must be 6500 centavos");
const water = items.find(i => i.id === "bev-05");
assert.equal(water.price_centavos, 2500, "Water price must be 2500 centavos");

console.log("\n✅ ALL 21 MENU IMAGES & DATABASE INTEGRITY VERIFIED SUCCESSFULLY!");
db.close();
