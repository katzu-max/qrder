"use client";

import React, { useState, useMemo } from "react";
import { RestaurantInfo, TableDetails } from "@/types/restaurant";
import { MenuCategory, MenuCategoryId, MenuItem } from "@/types/menu";
import { MENU_CATEGORIES, MENU_ITEMS } from "@/data/menu";
import { ServiceModeSelector } from "./ServiceModeSelector";
import { SearchBar } from "@/components/menu/SearchBar";
import { CategoryNav } from "@/components/menu/CategoryNav";
import { MenuList } from "@/components/menu/MenuList";
import { CartBottomBar } from "@/components/cart/CartBottomBar";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { MapPin } from "lucide-react";

interface RestaurantMenuClientProps {
  restaurant: RestaurantInfo;
  table: TableDetails;
  initialCategories?: MenuCategory[];
  initialItems?: MenuItem[];
  isQrVerified?: boolean;
  qrToken?: string;
}

export const RestaurantMenuClient: React.FC<RestaurantMenuClientProps> = ({
  restaurant,
  table,
  initialCategories,
  initialItems,
  isQrVerified,
  qrToken,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<MenuCategoryId>("all");

  const categories = initialCategories && initialCategories.length > 0 ? initialCategories : MENU_CATEGORIES;
  const items = initialItems && initialItems.length > 0 ? initialItems : MENU_ITEMS;

  const filteredItems = useMemo(() => {
    const categoryOrder = new Map(categories.map(({ id }, index) => [id, index]));
    const query = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      const matchesCategory =
        activeCategory === "all" || item.category === activeCategory;

      const matchesSearch =
        query === "" ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.tags?.some((t) => t.toLowerCase().includes(query));

      return matchesCategory && matchesSearch;
    }).sort((first, second) =>
      (categoryOrder.get(first.category) ?? categories.length) -
      (categoryOrder.get(second.category) ?? categories.length)
    );
  }, [categories, items, activeCategory, searchQuery]);

  const handleResetFilters = () => {
    setSearchQuery("");
    setActiveCategory("all");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 sm:px-6">
      <section className="border-b border-gray-200 pb-5 pt-4 sm:pb-7 sm:pt-6" aria-labelledby="menu-title">
        <div className="rounded-xl bg-brand-maroon px-4 py-4 text-white sm:px-6 sm:py-6">
          <p className="flex items-center gap-1.5 text-sm font-medium text-white/85">
            <MapPin className="size-4 shrink-0 text-[var(--brand-strip-green)]" aria-hidden="true" />
            {restaurant.name} · Table {table.number}
            {isQrVerified && <span className="sr-only">, QR verified</span>}
          </p>
          <h1 id="menu-title" className="qrder-display mt-2 text-[2.9rem] leading-[0.98] sm:text-6xl">
            Menu
          </h1>
        </div>
        <div className="mt-5">
          <ServiceModeSelector tableNumber={table.number} />
        </div>
      </section>

      <div className="sticky top-16 z-20 -mx-4 bg-[#faf9f6] px-4 pt-3 sm:-mx-6 sm:px-6">
        <div className="sm:max-w-sm">
          <SearchBar value={searchQuery} onChange={setSearchQuery} />
        </div>
        <CategoryNav
          categories={categories}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
        />
      </div>

      <section className="pt-5" aria-label="Menu items">
        <MenuList items={filteredItems} onResetFilters={handleResetFilters} />
      </section>

      <CartBottomBar />
      <CartDrawer
        tableNumber={table.number}
        restaurantId={restaurant.id}
        restaurantName={restaurant.name}
        qrToken={qrToken}
      />
    </div>
  );
};
