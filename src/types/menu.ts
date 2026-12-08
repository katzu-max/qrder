export type MenuCategoryId =
  | "all"
  | "burgers"
  | "chicken"
  | "rice-meals"
  | "sides"
  | "beverages";

export interface MenuCategory {
  id: MenuCategoryId;
  name: string;
  iconName: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: MenuCategoryId;
  isAvailable: boolean;
  tags?: string[];
  preparationTimeMinutes?: number;
  badge?: "Best Seller" | "Popular" | "Chef Special" | "New";
  iconType: "burger" | "chicken" | "rice" | "fries" | "drink" | "dessert";
  imagePath?: string;
}
