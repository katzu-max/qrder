import { RestaurantInfo, TableDetails } from "@/types/restaurant";

export const DEMO_RESTAURANT: RestaurantInfo = {
  id: "demo-cafe",
  name: "Technopreneurship Demo",
  tagline: "Scan. Order. Enjoy.",
  description: "A fast-casual campus cafeteria dining experience designed for busy students and lunch-break diners.",
  location: "Campus Student Hub, Building A (Floor 1)",
  currency: "₱",
  tables: ["table-01", "table-02", "table-03", "table-04", "table-05", "table-06", "table-07", "table-08"],
};

export const DEMO_TABLE: TableDetails = {
  id: "table-05",
  name: "Table 05",
  number: "05",
  status: "available",
};
