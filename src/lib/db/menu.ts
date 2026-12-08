import { getDb } from "./index";
import { MenuCategory, MenuItem } from "@/types/menu";

export interface RestaurantMenuData {
  categories: MenuCategory[];
  items: MenuItem[];
}

export function getRestaurantMenu(restaurantId: string = "demo-cafe"): RestaurantMenuData {
  const db = getDb();

  // Query categories
  const categoryRows = db.prepare(`
    SELECT id, name, icon_name as iconName
    FROM menu_categories
    WHERE restaurant_id = ?
    ORDER BY display_order ASC
  `).all(restaurantId) as Array<{
    id: MenuCategory["id"];
    name: string;
    iconName: string;
  }>;

  const categories: MenuCategory[] = [
    { id: "all", name: "All Items", iconName: "Utensils" },
    ...categoryRows,
  ];

  // Query items
  const itemRows = db.prepare(`
    SELECT
      id, category_id as category, name, description,
      price_centavos, is_available as isAvailable, badge,
      icon_type as iconType, image_path as imagePath,
      prep_time_minutes as preparationTimeMinutes, tags
    FROM menu_items
    WHERE restaurant_id = ?
    ORDER BY id ASC
  `).all(restaurantId) as Array<{
    id: string;
    category: MenuItem["category"];
    name: string;
    description: string;
    price_centavos: number;
    isAvailable: number;
    badge: MenuItem["badge"] | null;
    iconType: MenuItem["iconType"];
    imagePath: string | null;
    preparationTimeMinutes: number;
    tags: string | null;
  }>;

  const items: MenuItem[] = itemRows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price_centavos / 100, // convert centavos to Philippine Pesos
    category: row.category,
    isAvailable: Boolean(row.isAvailable),
    badge: row.badge || undefined,
    iconType: row.iconType,
    imagePath: row.imagePath || undefined,
    preparationTimeMinutes: row.preparationTimeMinutes,
    tags: row.tags ? JSON.parse(row.tags) : [],
  }));

  return { categories, items };
}
