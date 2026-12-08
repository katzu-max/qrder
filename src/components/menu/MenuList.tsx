"use client";

import React from "react";
import { MenuItem } from "@/types/menu";
import { MenuItemCard } from "./MenuItemCard";
import { SearchX } from "lucide-react";

interface MenuListProps {
  items: MenuItem[];
  onResetFilters?: () => void;
}

export const MenuList: React.FC<MenuListProps> = ({ items, onResetFilters }) => {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-xl border border-gray-200/80 my-4 shadow-xs">
        <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-3 text-gray-400">
          <SearchX className="w-7 h-7" />
        </div>
        <h4 className="text-base font-bold text-gray-900">No items found</h4>
        <p className="text-xs text-gray-500 mt-1 max-w-xs">
          Try a different search or category.
        </p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 px-4 py-2 rounded-xl text-xs font-bold text-[#45030e] bg-[#fdf2f4] hover:bg-[#fae1e5] transition-colors"
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-y-0 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
      {items.map((item) => (
        <MenuItemCard key={item.id} item={item} />
      ))}
    </div>
  );
};
