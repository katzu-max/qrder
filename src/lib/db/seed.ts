import Database from "better-sqlite3";
import { DEMO_RESTAURANT } from "@/data/restaurant";
import { MENU_CATEGORIES, MENU_ITEMS } from "@/data/menu";

export function seedDatabase(db: Database.Database): void {
  const insertRestaurant = db.prepare(`
    INSERT OR IGNORE INTO restaurants (id, name, tagline, description, location, currency)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertTable = db.prepare(`
    INSERT OR IGNORE INTO restaurant_tables (id, restaurant_id, table_number, qr_code_token, is_active)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertCategory = db.prepare(`
    INSERT OR IGNORE INTO menu_categories (id, restaurant_id, name, icon_name, display_order)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertMenuItem = db.prepare(`
    INSERT OR IGNORE INTO menu_items (
      id, restaurant_id, category_id, name, description,
      price_centavos, is_available, badge, icon_type, image_path,
      prep_time_minutes, tags
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedTransaction = db.transaction(() => {
    // 1. Seed Restaurant
    insertRestaurant.run(
      DEMO_RESTAURANT.id,
      DEMO_RESTAURANT.name,
      DEMO_RESTAURANT.tagline,
      DEMO_RESTAURANT.description,
      DEMO_RESTAURANT.location,
      DEMO_RESTAURANT.currency
    );

    // 2. Seed Tables (Table 01 to Table 08)
    const tables = ["01", "02", "03", "04", "05", "06", "07", "08"];
    for (const num of tables) {
      const tableId = `table-${num}`;
      const token = `qr-${DEMO_RESTAURANT.id}-table-${num}`;
      insertTable.run(tableId, DEMO_RESTAURANT.id, num, token, 1);
    }

    // 3. Seed Menu Categories
    let order = 0;
    for (const cat of MENU_CATEGORIES) {
      if (cat.id === "all") continue;
      insertCategory.run(
        cat.id,
        DEMO_RESTAURANT.id,
        cat.name,
        cat.iconName,
        order++
      );
    }

    // 4. Seed Menu Items (convert pesos to integer centavos)
    for (const item of MENU_ITEMS) {
      const centavos = Math.round(item.price * 100);
      insertMenuItem.run(
        item.id,
        DEMO_RESTAURANT.id,
        item.category,
        item.name,
        item.description,
        centavos,
        item.isAvailable ? 1 : 0,
        item.badge || null,
        item.iconType,
        item.imagePath || null,
        item.preparationTimeMinutes || 5,
        JSON.stringify(item.tags || [])
      );
    }
  });

  seedTransaction();
}
