export type OrderMode = "dine_in_table" | "dine_in_pickup" | "takeout";

export interface RestaurantInfo {
  id: string;
  name: string;
  tagline: string;
  description: string;
  location: string;
  currency: string;
  tables: string[];
}

export interface TableDetails {
  id: string;
  name: string;
  number: string;
  status: "available" | "occupied";
}
