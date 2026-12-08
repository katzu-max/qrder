"use client";

import React, { useState } from "react";
import {
  Clock,
  CheckCircle2,
  Flame,
  BellRing,
  CheckCheck,
  XCircle,
  Utensils,
  MapPin,
  AlertTriangle,
  Loader2,
  ShoppingBag,
  Banknote,
  Smartphone,
} from "lucide-react";

export interface KitchenOrderItem {
  id: string;
  menuItemId: string;
  itemName: string;
  quantity: number;
  unitPricePesos: number;
  subtotalPesos: number;
  notes: string | null;
}

export interface KitchenOrderPayment {
  id: string;
  method: "cash_counter" | "gcash_demo" | "maya_demo";
  status:
    | "awaiting_counter"
    | "awaiting_demo_payment"
    | "simulated_paid"
    | "demo_cash_received"
    | "demo_failed"
    | "demo_cancelled";
  amountPesos: number;
  demonstrationReference: string;
}

export interface KitchenOrder {
  id: string;
  orderNumber: string;
  restaurantId: string;
  tableNumber: string | null;
  serviceMode: "dine_in_table" | "dine_in_pickup" | "takeout";
  status: "pending" | "confirmed" | "preparing" | "ready" | "completed" | "cancelled";
  subtotalPesos: number;
  totalPesos: number;
  customerNotes: string | null;
  createdAt: string;
  updatedAt: string;
  items: KitchenOrderItem[];
  isNew?: boolean;
  payment?: KitchenOrderPayment | null;
  isPaid?: boolean;
  isLegacy?: boolean;
}

interface KitchenOrderCardProps {
  order: KitchenOrder;
  onUpdateStatus: (orderNumber: string, nextStatus: string, reason?: string) => Promise<void>;
}

export const KitchenOrderCard: React.FC<KitchenOrderCardProps> = ({ order, onUpdateStatus }) => {
  const [updating, setUpdating] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);

  const handleAction = async (nextStatus: string, reason?: string) => {
    setUpdating(true);
    try {
      await onUpdateStatus(order.orderNumber, nextStatus, reason);
      if (showCancelModal) {
        setShowCancelModal(false);
        setCancelReason("");
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      setCancelError("Please provide a reason for cancelling this order.");
      return;
    }
    setCancelError(null);
    await handleAction("cancelled", cancelReason.trim());
  };

  // Status visual configurations
  const getStatusBadge = () => {
    switch (order.status) {
      case "pending":
        return {
          icon: Clock,
          label: "PENDING ACCEPTANCE",
          bg: "bg-amber-100 text-amber-900 border-amber-300",
          ring: "ring-2 ring-amber-400",
        };
      case "confirmed":
        return {
          icon: CheckCircle2,
          label: "CONFIRMED — IN QUEUE",
          bg: "bg-blue-100 text-blue-900 border-blue-300",
          ring: "ring-1 ring-blue-300",
        };
      case "preparing":
        return {
          icon: Flame,
          label: "PREPARING IN KITCHEN",
          bg: "bg-purple-100 text-purple-900 border-purple-300 animate-pulse",
          ring: "ring-2 ring-purple-400",
        };
      case "ready":
        return {
          icon: BellRing,
          label: "READY FOR PICKUP/DELIVERY",
          bg: "bg-emerald-100 text-emerald-950 border-emerald-400 font-black",
          ring: "ring-3 ring-emerald-500",
        };
      case "completed":
        return {
          icon: CheckCheck,
          label: "COMPLETED",
          bg: "bg-gray-100 text-gray-700 border-gray-300",
          ring: "",
        };
      case "cancelled":
        return {
          icon: XCircle,
          label: "CANCELLED",
          bg: "bg-red-100 text-red-900 border-red-300",
          ring: "",
        };
    }
  };

  const badge = getStatusBadge();
  const StatusIcon = badge.icon;

  const getServiceLabel = () => {
    switch (order.serviceMode) {
      case "dine_in_table":
        return {
          label: `Table ${order.tableNumber || "—"} (Table Delivery)`,
          icon: MapPin,
          color: "text-rose-700 bg-rose-50 border-rose-200",
        };
      case "dine_in_pickup":
        return {
          label: `Table ${order.tableNumber || "—"} (Self-Pickup)`,
          icon: Utensils,
          color: "text-amber-700 bg-amber-50 border-amber-200",
        };
      case "takeout":
        return {
          label: "Take Out (To-Go)",
          icon: ShoppingBag,
          color: "text-indigo-700 bg-indigo-50 border-indigo-200",
        };
    }
  };

  const service = getServiceLabel();
  const ServiceIcon = service.icon;

  const getPaymentBadge = () => {
    if (!order.payment) {
      return {
        label: "Legacy Order",
        icon: Banknote,
        color: "text-gray-600 bg-gray-100 border-gray-200",
      };
    }
    switch (order.payment.status) {
      case "awaiting_counter":
        return {
          label: "Awaiting Counter Payment",
          icon: Banknote,
          color: "text-amber-800 bg-amber-50 border-amber-300 ring-1 ring-amber-300",
        };
      case "awaiting_demo_payment":
        return {
          label: "Awaiting Simulated E-Wallet",
          icon: Smartphone,
          color: "text-blue-800 bg-blue-50 border-blue-300 ring-1 ring-blue-300",
        };
      case "simulated_paid":
        return {
          label: "Demo Payment Confirmed ✓",
          icon: CheckCircle2,
          color: "text-emerald-800 bg-emerald-50 border-emerald-300",
        };
      case "demo_cash_received":
        return {
          label: "Demo Cash Recorded ✓",
          icon: CheckCircle2,
          color: "text-emerald-800 bg-emerald-50 border-emerald-300",
        };
      case "demo_failed":
        return {
          label: "Demo Payment Failed",
          icon: XCircle,
          color: "text-rose-800 bg-rose-50 border-rose-300",
        };
      case "demo_cancelled":
        return {
          label: "Demo Payment Cancelled",
          icon: AlertTriangle,
          color: "text-gray-700 bg-gray-100 border-gray-300",
        };
      default:
        return {
          label: order.payment.status,
          icon: Banknote,
          color: "text-gray-700 bg-gray-100 border-gray-200",
        };
    }
  };

  const paymentBadge = getPaymentBadge();
  const PaymentIcon = paymentBadge.icon;

  // Format creation time
  const formattedTime = new Date(order.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <>
      <div
        className={`bg-white rounded-2xl border transition-all shadow-sm flex flex-col justify-between overflow-hidden relative ${
          order.isNew ? "border-[#f43f5e] ring-4 ring-[#f43f5e]/30 shadow-md" : "border-gray-200 hover:shadow-md"
        }`}
      >
        {/* New Order Banner */}
        {order.isNew && (
          <div className="bg-gradient-to-r from-[#f43f5e] to-[#ec4899] text-white text-[11px] font-black uppercase tracking-wider px-3 py-1 text-center flex items-center justify-center gap-1.5 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-white animate-ping" />
            New Order Just Placed!
          </div>
        )}

        {/* Card Header */}
        <div className="p-4 border-b border-gray-100 bg-[#faf9f6]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xl sm:text-2xl font-black text-gray-950 tracking-tight block">
                {order.orderNumber}
              </span>
              <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                <Clock className="w-3.5 h-3.5 text-gray-400" />
                <span>{formattedTime}</span>
              </div>
            </div>

            {/* Status Pill with Icon & Text */}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border uppercase tracking-wide ${badge.bg} ${badge.ring}`}
            >
              <StatusIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{badge.label}</span>
            </span>
          </div>

          {/* Service Mode Badge & Payment Status Badge */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${service.color}`}
            >
              <ServiceIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{service.label}</span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${paymentBadge.color}`}
            >
              <PaymentIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{paymentBadge.label}</span>
            </span>
          </div>
        </div>

        {/* Food Items Queue List */}
        <div className="p-4 flex-1 space-y-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
            Order Items ({order.items.reduce((acc, it) => acc + it.quantity, 0)})
          </span>

          <ul className="divide-y divide-gray-100 text-sm">
            {order.items.map((item) => (
              <li key={item.id} className="py-2 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#45030e] text-white font-black text-xs shrink-0">
                      {item.quantity}×
                    </span>
                    <div>
                      <span className="font-bold text-gray-900 leading-snug block">
                        {item.itemName}
                      </span>
                      {item.notes && (
                        <p className="text-xs font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded mt-0.5 border border-amber-200/80 inline-block">
                          Note: {item.notes}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-gray-600 shrink-0">
                    ₱{item.subtotalPesos.toFixed(2)}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {/* Customer Special Notes */}
          {order.customerNotes && (
            <div className="mt-3 p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950">
              <span className="font-bold block text-blue-900">Customer Instructions:</span>
              <p className="mt-0.5">{order.customerNotes}</p>
            </div>
          )}
        </div>

        {/* Card Footer: Total & Actions */}
        <div className="p-4 bg-gray-50/80 border-t border-gray-100 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500 font-medium">Order Subtotal:</span>
            <div className="text-right">
              <span className="text-base font-black text-gray-900">₱{order.totalPesos.toFixed(2)}</span>
              <span className="block text-[10px] text-amber-700 font-medium">
                {order.isPaid ? "Demo Payment Confirmed" : "Demo Mode — Payment Pending"}
              </span>
            </div>
          </div>

          {/* Action Buttons Workflow */}
          <div className="pt-1 flex items-center gap-2">
            {order.status === "pending" && (
              <>
                {order.payment && !order.isPaid ? (
                  <div className="flex-1 py-2 px-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold text-center">
                    Awaiting Demo Payment
                  </div>
                ) : (
                  <button
                    onClick={() => handleAction("confirmed")}
                    disabled={updating}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {updating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>Accept Order</span>
                  </button>
                )}
                <button
                  onClick={() => setShowCancelModal(true)}
                  disabled={updating}
                  className="py-2.5 px-3 rounded-xl bg-gray-100 hover:bg-red-50 hover:text-red-700 text-gray-700 font-semibold text-xs border border-gray-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </>
            )}

            {order.status === "confirmed" && (
              <>
                <button
                  onClick={() => handleAction("preparing")}
                  disabled={updating}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {updating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Flame className="w-4 h-4" />}
                  <span>Start Preparing</span>
                </button>
                <button
                  onClick={() => setShowCancelModal(true)}
                  disabled={updating}
                  className="py-2.5 px-3 rounded-xl bg-gray-100 hover:bg-red-50 hover:text-red-700 text-gray-700 font-semibold text-xs border border-gray-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </>
            )}

            {order.status === "preparing" && (
              <>
                <button
                  onClick={() => handleAction("ready")}
                  disabled={updating}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#00c853] hover:bg-[#00b047] text-gray-950 font-black text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {updating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BellRing className="w-4 h-4" />}
                  <span>Mark Ready</span>
                </button>
                <button
                  onClick={() => setShowCancelModal(true)}
                  disabled={updating}
                  className="py-2.5 px-3 rounded-xl bg-gray-100 hover:bg-red-50 hover:text-red-700 text-gray-700 font-semibold text-xs border border-gray-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </>
            )}

            {order.status === "ready" && (
              <button
                onClick={() => handleAction("completed")}
                disabled={updating}
                className="w-full py-2.5 px-3 rounded-xl bg-[#45030e] hover:bg-[#5e0716] text-white font-bold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {updating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-4 h-4" />}
                <span>Mark Completed</span>
              </button>
            )}

            {order.status === "completed" && (
              <div className="w-full py-2 rounded-xl bg-gray-100 text-center text-xs font-bold text-gray-600 flex items-center justify-center gap-1.5">
                <CheckCheck className="w-3.5 h-3.5 text-gray-500" />
                <span>Order Completed</span>
              </div>
            )}

            {order.status === "cancelled" && (
              <div className="w-full py-2 rounded-xl bg-red-50 text-center text-xs font-bold text-red-700 border border-red-200 flex items-center justify-center gap-1.5">
                <XCircle className="w-3.5 h-3.5 text-red-600" />
                <span>Order Cancelled</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cancel Order Confirmation Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-lg font-bold text-gray-900">Cancel Order {order.orderNumber}?</h3>
              <p className="text-xs text-gray-500 mt-1">
                This will cancel the order in SQLite and notify the customer tracker. Please specify a reason:
              </p>
            </div>

            <div>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Out of stock ingredients, customer requested cancellation"
                rows={3}
                className="w-full text-xs p-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              {cancelError && <p className="text-xs text-red-600 font-semibold mt-1">{cancelError}</p>}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelError(null);
                }}
                disabled={updating}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Go Back
              </button>
              <button
                onClick={handleConfirmCancel}
                disabled={updating}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {updating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Cancel</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
