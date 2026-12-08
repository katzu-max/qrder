"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  ShoppingBag,
  Trash2,
  ArrowRight,
  AlertCircle,
  Loader2,
  Banknote,
  Smartphone,
  MapPin,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { BrandColorBar } from "@/components/brand/BrandColorBar";
import { CartItemRow } from "./CartItemRow";
import { PaymentMethod } from "@/lib/db/payments";

interface CartDrawerProps {
  tableNumber?: string;
  restaurantId?: string;
  restaurantName?: string;
  qrToken?: string;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  tableNumber = "05",
  restaurantId = "demo-cafe",
  restaurantName = "Technopreneurship Demo",
  qrToken,
}) => {
  const router = useRouter();
  const {
    items,
    isCartOpen,
    setIsCartOpen,
    subtotal,
    totalItems,
    clearCart,
    orderMode,
    setOrderMode,
  } = useCart();

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash_counter");
  const idempotencyKeyRef = useRef<string | null>(null);

  if (!isCartOpen) return null;

  const getModeTitle = () => {
    switch (orderMode) {
      case "dine_in_table":
        return `Table service · Table ${tableNumber}`;
      case "dine_in_pickup":
        return `Counter pickup`;
      case "takeout":
        return "Takeout";
      default:
        return "Dine In";
    }
  };

  const handleRealCheckout = async () => {
    if (items.length === 0 || submitting) return;

    setSubmitting(true);
    setErrorMessage(null);

    // Initialize or preserve idempotency key for this order attempt
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `order-${Date.now()}`;
    }

    try {
      const orderPayload = {
        restaurantId,
        tableNumber: orderMode !== "takeout" ? tableNumber : undefined,
        serviceMode: orderMode,
        qrToken: qrToken || undefined,
        paymentMethod,
        items: items.map((item) => ({
          menuItemId: item.menuItem.id,
          quantity: item.quantity,
          notes: item.notes,
        })),
        idempotencyKey: idempotencyKeyRef.current,
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to submit order to restaurant");
      }

      const createdOrder = data.order;

      // Store guest tracking token in localStorage for persistence
      try {
        localStorage.setItem(`qrder_token_${createdOrder.orderNumber}`, createdOrder.trackingToken);
        localStorage.setItem(
          "qrder_last_order",
          JSON.stringify({
            orderNumber: createdOrder.orderNumber,
            token: createdOrder.trackingToken,
            createdAt: createdOrder.createdAt,
            totalPesos: createdOrder.totalPesos,
          })
        );
      } catch {
        // ignore storage errors
      }

      // Generate new idempotency key for future new orders
      idempotencyKeyRef.current =
        typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `order-${Date.now()}`;

      // Clear the submitted cart only after confirmed server success
      clearCart();
      setIsCartOpen(false);

      // Route to payment simulation screen if e-wallet, or order tracking if cash
      if (paymentMethod === "gcash_demo" || paymentMethod === "maya_demo") {
        router.push(
          `/orders/${encodeURIComponent(createdOrder.orderNumber)}/payment?token=${encodeURIComponent(createdOrder.trackingToken)}`
        );
      } else {
        router.push(
          `/orders/${encodeURIComponent(createdOrder.orderNumber)}?token=${encodeURIComponent(createdOrder.trackingToken)}`
        );
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={() => !submitting && setIsCartOpen(false)}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="fixed inset-y-0 right-0 flex w-full max-w-md">
        <div className="w-full h-[100dvh] bg-white shadow-2xl flex flex-col">

          <BrandColorBar height="h-1" />

          {/* Drawer Header */}
          <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#4c0012] text-white">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-white/10 text-[var(--brand-strip-green)]">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base">Your cart</h3>
                <p className="text-xs text-white/80">
                  {restaurantName} • {totalItems} {totalItems === 1 ? "item" : "items"}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => setIsCartOpen(false)}
              className="grid size-11 place-items-center text-white hover:bg-white/15 rounded-xl transition-colors disabled:opacity-50"
              aria-label="Close cart"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Order Mode Badge / Selector in Cart */}
          <div className="px-4 py-3 bg-[#fdf2f4] border-b border-[#f43f5e]/15 flex items-center justify-between text-xs">
            <span className="font-bold text-[#45030e] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#45030e] shrink-0" />
              <span>Mode:</span>
              <span className="underline decoration-[#45030e]/30">{getModeTitle()}</span>
            </span>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                const nextMode =
                  orderMode === "dine_in_table"
                    ? "dine_in_pickup"
                    : orderMode === "dine_in_pickup"
                    ? "takeout"
                    : "dine_in_table";
                setOrderMode(nextMode);
              }}
              className="font-semibold text-xs text-[#45030e] hover:underline disabled:opacity-50"
            >
              Change
            </button>
          </div>

          {/* Items Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-400">
                <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                  <ShoppingBag className="w-8 h-8 text-gray-300" />
                </div>
                <h4 className="font-bold text-gray-800 text-sm">Your order is empty</h4>
                <p className="text-xs text-gray-500 mt-1 max-w-xs">
                  Add something from the menu to start your order.
                </p>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(false)}
                  className="mt-4 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#45030e] hover:bg-[#5f0817] transition-all"
                >
                  Browse menu
                </button>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {items.map((item) => (
                  <CartItemRow key={item.menuItem.id} item={item} />
                ))}

                <div className="pt-3 flex justify-end">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={clearCart}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-red-600 transition-colors py-1 px-2 rounded-lg hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear cart</span>
                  </button>
                </div>

                {/* Payment Demonstration Options (Scrollable inside body for small mobile viewports) */}
                <div className="pt-4 mt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Payment method
                    </span>
                    <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/60">
                      Demo only
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {/* Cash at Counter */}
                    <label
                      className={`flex items-center gap-3 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                        paymentMethod === "cash_counter"
                          ? "border-[#45030e] bg-[#fdf2f4] ring-1 ring-[#45030e]"
                          : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="cash_counter"
                        checked={paymentMethod === "cash_counter"}
                        onChange={() => setPaymentMethod("cash_counter")}
                        disabled={submitting}
                        className="sr-only"
                      />
                      <div
                        className={`p-1.5 rounded-lg shrink-0 ${
                          paymentMethod === "cash_counter"
                            ? "bg-[#45030e] text-white"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        <Banknote className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-gray-900">Cash at counter</span>
                          {paymentMethod === "cash_counter" && (
                            <span className="w-2 h-2 rounded-full bg-[#45030e]" />
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 truncate">
                          Show your order number at the counter
                        </p>
                      </div>
                    </label>

                    {/* GCash Simulated Payment */}
                    <label
                      className={`flex items-center gap-3 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                        paymentMethod === "gcash_demo"
                          ? "border-[#005ce6] bg-blue-50/60 ring-1 ring-[#005ce6]"
                          : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="gcash_demo"
                        checked={paymentMethod === "gcash_demo"}
                        onChange={() => setPaymentMethod("gcash_demo")}
                        disabled={submitting}
                        className="sr-only"
                      />
                      <div
                        className={`p-1.5 rounded-lg shrink-0 ${
                          paymentMethod === "gcash_demo"
                            ? "bg-[#005ce6] text-white"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-gray-900">GCash — Simulated Payment</span>
                          {paymentMethod === "gcash_demo" && (
                            <span className="w-2 h-2 rounded-full bg-[#005ce6]" />
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 truncate">
                          Simulated e-wallet checkout
                        </p>
                      </div>
                    </label>

                    {/* Maya Simulated Payment */}
                    <label
                      className={`flex items-center gap-3 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                        paymentMethod === "maya_demo"
                          ? "border-[#15803d] bg-emerald-50/60 ring-1 ring-[#15803d]"
                          : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="maya_demo"
                        checked={paymentMethod === "maya_demo"}
                        onChange={() => setPaymentMethod("maya_demo")}
                        disabled={submitting}
                        className="sr-only"
                      />
                      <div
                        className={`p-1.5 rounded-lg shrink-0 ${
                          paymentMethod === "maya_demo"
                            ? "bg-[#15803d] text-white"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-gray-900">Maya — Simulated Payment</span>
                          {paymentMethod === "maya_demo" && (
                            <span className="w-2 h-2 rounded-full bg-[#15803d]" />
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 truncate">
                          Simulated e-wallet checkout
                        </p>
                      </div>
                    </label>
                  </div>

                  <p className="text-[10px] text-gray-400 italic text-center pt-1">
                    All payments are simulated. No money is collected.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Submission Error Banner */}
          {errorMessage && (
            <div className="p-3.5 mx-4 mb-2 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs shadow-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold">Unable to complete order</p>
                <p className="text-[11px] text-rose-700 mt-0.5">{errorMessage}</p>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-rose-400 hover:text-rose-700 font-bold ml-1"
              >
                ✕
              </button>
            </div>
          )}

          {/* Real SQLite Ordering Footer */}
          {items.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-gray-200 bg-gray-50/95 space-y-3 shrink-0">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-sm font-semibold text-[#30251f]">Total</span>
                <span className="text-xl font-bold tabular-nums text-[#45030e]">₱{subtotal.toFixed(2)}</span>
              </div>

              {/* Real Order Submit Button */}
              <button
                type="button"
                disabled={submitting}
                onClick={handleRealCheckout}
                className="w-full py-3.5 px-4 rounded-2xl bg-[var(--brand-strip-green)] hover:bg-[#00b248] text-gray-950 font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-gray-950" />
                    <span>Placing your order…</span>
                  </>
                ) : (
                  <>
                    <span>
                      {paymentMethod === "cash_counter"
                        ? "Place order"
                        : paymentMethod === "gcash_demo"
                        ? "Continue to GCash demo"
                        : "Continue to Maya demo"}
                    </span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </>
                )}
              </button>

            </div>
          )}
        </div>
      </div>
    </div>
  );
};
