"use client";

import React, { useState } from "react";
import { KitchenOrder } from "./KitchenOrderCard";
import { CheckCheck, XCircle, Clock, Filter } from "lucide-react";

interface KitchenHistoryTabProps {
  orders: KitchenOrder[];
}

export const KitchenHistoryTab: React.FC<KitchenHistoryTabProps> = ({ orders }) => {
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "cancelled">("all");

  const filtered = orders.filter((o) => {
    if (statusFilter === "all") return true;
    return o.status === statusFilter;
  });

  return (
    <div className="space-y-4">
      {/* Sub-filters for History */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setStatusFilter("all")}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === "all" ? "bg-white text-gray-900 shadow-xs font-bold" : "text-gray-600 hover:text-gray-900"
            }`}
          >
            All History ({orders.length})
          </button>
          <button
            onClick={() => setStatusFilter("completed")}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === "completed"
                ? "bg-white text-emerald-800 shadow-xs font-bold"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Completed ({orders.filter((o) => o.status === "completed").length})
          </button>
          <button
            onClick={() => setStatusFilter("cancelled")}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === "cancelled"
                ? "bg-white text-red-800 shadow-xs font-bold"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Cancelled ({orders.filter((o) => o.status === "cancelled").length})
          </button>
        </div>

        <span className="text-xs text-gray-500">
          Showing {filtered.length} {filtered.length === 1 ? "record" : "records"}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-3xl border border-gray-200 p-6">
          <Filter className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-gray-700">No Orders in History</h4>
          <p className="text-xs text-gray-500 mt-1">
            Completed or cancelled orders will be archived and shown here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((order) => {
            const isCompleted = order.status === "completed";
            const StatusIcon = isCompleted ? CheckCheck : XCircle;

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-lg font-black text-gray-900 block">{order.orderNumber}</span>
                    <span className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3 text-gray-400" />
                      {new Date(order.createdAt).toLocaleDateString()} at{" "}
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                      isCompleted
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-red-50 text-red-800 border-red-200"
                    }`}
                  >
                    <StatusIcon className="w-3.5 h-3.5" />
                    <span className="uppercase">{order.status}</span>
                  </span>
                </div>

                {/* Table / Service info */}
                <div className="text-xs text-gray-600 flex items-center gap-2">
                  <span className="font-semibold bg-gray-100 px-2 py-0.5 rounded">
                    {order.serviceMode === "takeout"
                      ? "Take Out"
                      : `Table ${order.tableNumber || "—"}`}
                  </span>
                  <span className="text-gray-400">•</span>
                  <span>{order.items.reduce((acc, it) => acc + it.quantity, 0)} items</span>
                  <span className="text-gray-400">•</span>
                  <span className="font-bold text-gray-900">₱{order.totalPesos.toFixed(2)}</span>
                </div>

                {/* Condensed items list */}
                <div className="text-xs text-gray-600 bg-[#faf9f6] p-2.5 rounded-xl border border-gray-100 space-y-1">
                  {order.items.map((it) => (
                    <div key={it.id} className="flex justify-between text-[11px]">
                      <span className="truncate pr-2">
                        {it.quantity}× {it.itemName}
                      </span>
                      <span className="text-gray-500 shrink-0">₱{it.subtotalPesos.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
