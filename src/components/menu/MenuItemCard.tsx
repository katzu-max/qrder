"use client";

import { Plus, Minus } from "lucide-react";
import type { MenuItem } from "@/types/menu";
import { FoodVisualBadge } from "./FoodVisualBadge";
import { useCart } from "@/context/CartContext";

export function MenuItemCard({ item }: { item: MenuItem }) {
  const { addItem, updateQuantity, getItemQuantity, isMounted } = useCart();
  const quantityInCart = isMounted ? getItemQuantity(item.id) : 0;

  return (
    <article className="grid grid-cols-[minmax(0,1fr)_6.5rem] items-start gap-x-3 border-b border-gray-200 py-4 sm:flex sm:flex-col sm:gap-0 sm:overflow-hidden sm:rounded-xl sm:border sm:bg-white sm:py-0">
      <FoodVisualBadge
        iconType={item.iconType}
        isAvailable={item.isAvailable}
        imagePath={item.imagePath}
        className="col-start-2 row-start-1 aspect-square rounded-lg sm:aspect-[16/10] sm:rounded-none"
      />

      <div className="col-start-1 row-start-1 flex h-full min-w-0 flex-col gap-2.5 sm:w-full sm:p-4">
        <div>
          <h3 className="font-semibold leading-snug text-gray-900 sm:text-lg">{item.name}</h3>
          <p className="mt-1 text-sm leading-snug text-gray-600">{item.description}</p>
        </div>

        <div className="mt-auto flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="font-semibold tabular-nums text-[#45030e]">₱{item.price.toFixed(2)}</span>
          {!item.isAvailable ? (
            <span className="text-xs font-semibold text-gray-600">Sold out</span>
          ) : quantityInCart > 0 ? (
            <div className="inline-flex shrink-0 items-center rounded-lg border border-gray-300 bg-white text-sm text-[#45030e]">
              <button
                type="button"
                onClick={() => updateQuantity(item.id, quantityInCart - 1)}
                className="grid size-10 cursor-pointer place-items-center rounded-l-lg hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-1"
                aria-label={`Decrease ${item.name} quantity`}
              >
                <Minus className="size-4" />
              </button>
              <span className="min-w-5 text-center font-semibold tabular-nums">{quantityInCart}</span>
              <button
                type="button"
                onClick={() => updateQuantity(item.id, quantityInCart + 1)}
                className="grid size-10 cursor-pointer place-items-center rounded-r-lg hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-1"
                aria-label={`Increase ${item.name} quantity`}
              >
                <Plus className="size-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addItem(item, 1)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 text-sm font-semibold text-[#45030e] hover:bg-[#fdf2f4] focus-visible:outline-2 focus-visible:outline-offset-1"
              aria-label={`Add ${item.name} to cart`}
            >
              <Plus className="size-4" /> Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
