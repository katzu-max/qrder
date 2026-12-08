"use client";

import React from "react";
import { Clock, CheckCircle2, Flame, BellRing, CheckCheck } from "lucide-react";

interface KitchenSummaryCardsProps {
  summary: {
    pending: number;
    confirmed: number;
    preparing: number;
    ready: number;
    completedToday: number;
  };
  activeFilter?: string | null;
  onSelectFilter?: (status: string | null) => void;
}

export const KitchenSummaryCards: React.FC<KitchenSummaryCardsProps> = ({
  summary,
  activeFilter,
  onSelectFilter,
}) => {
  const cards = [
    {
      id: "pending",
      label: "Pending",
      sublabel: "Awaiting Acceptance",
      count: summary.pending,
      icon: Clock,
      color: "text-amber-800",
      bg: "bg-amber-50 border-amber-200",
      badgeBg: "bg-amber-200/80 text-amber-900",
      activeRing: "ring-2 ring-amber-500",
    },
    {
      id: "confirmed",
      label: "Confirmed",
      sublabel: "In Kitchen Queue",
      count: summary.confirmed,
      icon: CheckCircle2,
      color: "text-blue-800",
      bg: "bg-blue-50 border-blue-200",
      badgeBg: "bg-blue-200/80 text-blue-900",
      activeRing: "ring-2 ring-blue-500",
    },
    {
      id: "preparing",
      label: "Preparing",
      sublabel: "Active on Grill/Fryer",
      count: summary.preparing,
      icon: Flame,
      color: "text-purple-800",
      bg: "bg-purple-50 border-purple-200",
      badgeBg: "bg-purple-200/80 text-purple-900",
      activeRing: "ring-2 ring-purple-500",
    },
    {
      id: "ready",
      label: "Ready",
      sublabel: "For Pickup / Table",
      count: summary.ready,
      icon: BellRing,
      color: "text-emerald-800",
      bg: "bg-emerald-50 border-emerald-300",
      badgeBg: "bg-emerald-300/80 text-emerald-950 font-black",
      activeRing: "ring-2 ring-emerald-500",
    },
    {
      id: "completed",
      label: "Completed",
      sublabel: "Served Today",
      count: summary.completedToday,
      icon: CheckCheck,
      color: "text-gray-800",
      bg: "bg-gray-50 border-gray-200",
      badgeBg: "bg-gray-200/80 text-gray-800",
      activeRing: "ring-2 ring-gray-500",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {cards.map((c) => {
        const Icon = c.icon;
        const isSelected = activeFilter === c.id;

        return (
          <button
            key={c.id}
            onClick={() => onSelectFilter && onSelectFilter(isSelected ? null : c.id)}
            className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer ${c.bg} ${
              isSelected ? `${c.activeRing} shadow-md` : "hover:shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {c.label}
              </span>
              <Icon className={`w-4 h-4 ${c.color}`} />
            </div>

            <div className="flex items-baseline justify-between">
              <span className={`text-2xl sm:text-3xl font-black ${c.color}`}>{c.count}</span>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${c.badgeBg}`}>
                {c.count === 1 ? "1 order" : `${c.count} orders`}
              </span>
            </div>

            <span className="text-[10px] text-gray-500 block mt-1 truncate">{c.sublabel}</span>
          </button>
        );
      })}
    </div>
  );
};
