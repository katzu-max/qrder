"use client";

import { ChevronRight } from "lucide-react";
import { useCart } from "@/context/CartContext";

export function CartBottomBar() {
  const { totalItems, subtotal, setIsCartOpen, isMounted } = useCart();

  if (!isMounted || totalItems === 0) return null;

  return (
    <aside className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={() => setIsCartOpen(true)}
        className="pointer-events-auto mx-auto flex min-h-14 w-full max-w-lg cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#45030e] px-4 py-3 text-white shadow-lg hover:bg-[#5f0817] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#45030e]"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          View cart <span className="text-[var(--brand-strip-green)]">· {totalItems} {totalItems === 1 ? "item" : "items"}</span>
        </span>
        <span className="flex items-center gap-1.5 font-semibold tabular-nums">
          ₱{subtotal.toFixed(2)} <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      </button>
    </aside>
  );
}
