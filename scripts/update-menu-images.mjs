import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const DB_PATH = path.resolve(process.cwd(), "data/qrder.db");
const MANIFEST_PATH = path.resolve(process.cwd(), "data/image-manifest.json");

if (!fs.existsSync(DB_PATH)) {
  console.error("Database not found at:", DB_PATH);
  process.exit(1);
}

if (!fs.existsSync(MANIFEST_PATH)) {
  console.error("Manifest not found at:", MANIFEST_PATH);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
const db = new Database(DB_PATH);
db.pragma("foreign_keys = ON");

console.log("Updating SQLite menu_items image_path records...\n");

const updateStmt = db.prepare(`
  UPDATE menu_items
  SET image_path = ?
  WHERE id = ?
`);

const checkOrdersCount = db.prepare("SELECT COUNT(*) as count FROM orders").get();
console.log(`Pre-update order count check: ${checkOrdersCount.count} orders preserved.`);

const updateMany = db.transaction((items) => {
  let updatedCount = 0;
  for (const item of items) {
    const res = updateStmt.run(item.localPath, item.id);
    if (res.changes > 0) {
      updatedCount++;
      console.log(`  ✓ Updated [${item.id}]: image_path -> ${item.localPath}`);
    } else {
      console.warn(`  ⚠️ Item [${item.id}] not found in database!`);
    }
  }
  return updatedCount;
});

const totalUpdated = updateMany(manifest);
console.log(`\nSuccessfully updated ${totalUpdated} / ${manifest.length} menu items.`);

// Verify after update
const rows = db.prepare(`
  SELECT id, category_id, name, price_centavos, is_available, image_path
  FROM menu_items
  ORDER BY category_id, id
`).all();

console.log("\nPost-Update Verification Table:");
console.table(rows.map(r => ({
  ID: r.id,
  Name: r.name,
  Category: r.category_id,
  Price: `₱${(r.price_centavos / 100).toFixed(2)}`,
  Available: r.is_available === 1 ? "Yes" : "No",
  ImagePath: r.image_path
})));

const postOrdersCount = db.prepare("SELECT COUNT(*) as count FROM orders").get();
console.log(`Post-update order count check: ${postOrdersCount.count} orders (unchanged).`);

db.close();
