"use client";

import type { MenuCategory, MenuCategoryId } from "@/types/menu";

interface CategoryNavProps {
  categories: MenuCategory[];
  activeCategory: MenuCategoryId;
  onSelectCategory: (id: MenuCategoryId) => void;
}

const compactLabels: Partial<Record<MenuCategoryId, string>> = {
  all: "All",
  chicken: "Chicken",
  "rice-meals": "Rice",
  beverages: "Drinks",
};

export function CategoryNav({ categories, activeCategory, onSelectCategory }: CategoryNavProps) {
  return (
    <nav className="no-scrollbar mt-2 flex gap-4 sm:gap-6 overflow-x-auto border-b border-gray-200 px-1" aria-label="Menu categories">
      {categories.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={activeCategory === id}
          onClick={() => onSelectCategory(id)}
          className="min-h-11 shrink-0 cursor-pointer border-b-2 border-transparent px-0.5 text-sm font-semibold text-gray-600 hover:text-[#45030e] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#45030e] aria-pressed:border-[#45030e] aria-pressed:text-[#45030e]"
        >
          {compactLabels[id] ?? name}
        </button>
      ))}
    </nav>
  );
}
