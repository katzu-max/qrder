"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { BrandColorBar } from "@/components/brand/BrandColorBar";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useCart } from "@/context/CartContext";

interface HeaderProps {
  showStaffLink?: boolean;
  showCart?: boolean;
}

export function Header({ showStaffLink = false, showCart = false }: HeaderProps) {
  const { totalItems, setIsCartOpen, isMounted } = useCart();
  const count = isMounted ? totalItems : 0;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#4c0012] text-white">
      <BrandColorBar height="h-1" />
      <div className="mx-auto flex h-[59px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <BrandLogo size="sm" />
        <div className="flex items-center gap-4">
          {showCart ? (
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3 text-sm font-semibold text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2"
              aria-label={`View cart, ${count} ${count === 1 ? "item" : "items"}`}
            >
              <ShoppingBag className="size-4" aria-hidden="true" /> Cart
              {count > 0 && <span className="rounded-md bg-[var(--brand-strip-green)] px-1.5 text-gray-950 tabular-nums" aria-hidden="true">{count}</span>}
            </button>
          ) : showStaffLink && (
            <Link href="/kitchen/login" className="text-sm font-semibold text-white underline-offset-4 hover:underline">
              Staff sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
