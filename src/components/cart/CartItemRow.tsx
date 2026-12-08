"use client";

import { Plus, Minus, Trash2 } from "lucide-react";
import type { CartItem } from "@/types/cart";
import { useCart } from "@/context/CartContext";

export function CartItemRow({ item }: { item: CartItem }) {
  const { updateQuantity, removeItem } = useCart();
  const { name, id, price } = item.menuItem;

  return (
    <div className="py-3">
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-sm font-semibold leading-snug text-gray-900">{name}</h4>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-gray-900">
          ₱{(item.quantity * price).toFixed(2)}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-3">
        <span className="text-xs tabular-nums text-gray-600">₱{price.toFixed(2)} each</span>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-gray-300 bg-white text-[#45030e]">
            <button
              type="button"
              onClick={() => updateQuantity(id, item.quantity - 1)}
              className="grid size-10 cursor-pointer place-items-center rounded-l-lg hover:bg-gray-100 focus-visible:outline-2"
              aria-label={`Decrease ${name} quantity`}
            >
              <Minus className="size-4" />
            </button>
            <span className="min-w-5 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
            <button
              type="button"
              onClick={() => updateQuantity(id, item.quantity + 1)}
              className="grid size-10 cursor-pointer place-items-center rounded-r-lg hover:bg-gray-100 focus-visible:outline-2"
              aria-label={`Increase ${name} quantity`}
            >
              <Plus className="size-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => removeItem(id)}
            className="grid size-10 cursor-pointer place-items-center rounded-lg text-gray-600 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-2"
            aria-label={`Remove ${name} from cart`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
