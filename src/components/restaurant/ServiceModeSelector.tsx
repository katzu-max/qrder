"use client";

import { useCart } from "@/context/CartContext";
import type { OrderMode } from "@/types/restaurant";

const serviceModes: { id: OrderMode; label: string }[] = [
  { id: "dine_in_table", label: "Table service" },
  { id: "dine_in_pickup", label: "Counter pickup" },
  { id: "takeout", label: "Takeout" },
];

export function ServiceModeSelector({ tableNumber }: { tableNumber: string }) {
  const { orderMode, setOrderMode } = useCart();
  const descriptions: Record<OrderMode, string> = {
    dine_in_table: `We’ll bring your order to Table ${tableNumber}.`,
    dine_in_pickup: "Pick up your order at the counter when it’s ready.",
    takeout: "Pick up your packed order at the counter.",
  };

  return (
    <fieldset className="max-w-lg" aria-describedby="service-mode-description">
      <legend className="mb-2 text-sm font-semibold text-gray-900">How would you like your order?</legend>
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-gray-200 bg-gray-100 p-1">
        {serviceModes.map(({ id, label }) => (
          <label
            key={id}
            className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-1 py-1.5 text-center text-xs font-semibold leading-tight text-gray-700 has-checked:bg-[#45030e] has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#45030e] sm:px-3 sm:text-sm"
          >
            <input
              className="sr-only"
              type="radio"
              name="service-mode"
              value={id}
              checked={orderMode === id}
              onChange={() => setOrderMode(id)}
            />
            {label}
          </label>
        ))}
      </div>
      <p id="service-mode-description" className="mt-2 text-xs text-gray-600 sm:text-sm">
        {descriptions[orderMode]}
      </p>
    </fieldset>
  );
}
