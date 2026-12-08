"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Wifi,
  WifiOff,
  LogOut,
  Volume2,
  VolumeX,
  RefreshCw,
  AlertCircle,
  Inbox,
  ChefHat,
  History,
  CheckCircle2,
  QrCode,
  Banknote,
} from "lucide-react";
import { BrandColorBar } from "@/components/brand/BrandColorBar";
import { KitchenOrder, KitchenOrderCard } from "./KitchenOrderCard";
import { KitchenSummaryCards } from "./KitchenSummaryCards";
import { KitchenHistoryTab } from "./KitchenHistoryTab";
import { audioAlerts } from "./AudioAlerts";

interface StaffInfo {
  id: string;
  username: string;
  displayName: string;
  role: string;
  restaurantId: string;
}

interface KitchenDashboardClientProps {
  initialStaff: StaffInfo;
}

export const KitchenDashboardClient: React.FC<KitchenDashboardClientProps> = ({ initialStaff }) => {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"queue" | "history">("queue");
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [historyOrders, setHistoryOrders] = useState<KitchenOrder[]>([]);
  const [summary, setSummary] = useState({
    pending: 0,
    confirmed: 0,
    preparing: 0,
    ready: 0,
    completedToday: 0,
  });

  const [currentTime, setCurrentTime] = useState("");
  const [isConnected, setIsConnected] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(() =>
    typeof window !== "undefined" ? audioAlerts.getAudioEnabled() : false
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef(true);

  // Live ticking clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) +
          " • " +
          now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleToggleAudio = () => {
    const nextState = !audioEnabled;
    audioAlerts.setAudioEnabled(nextState);
    setAudioEnabled(nextState);
  };

  // Fetch active queue orders
  const fetchQueueOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/kitchen/orders?view=active", {
        headers: { "Cache-Control": "no-cache" },
      });

      if (res.status === 401) {
        router.push("/kitchen/login");
        return;
      }

      if (!res.ok) throw new Error("Connection failed");

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      const incomingOrders: KitchenOrder[] = data.orders || [];

      // Detect newly arrived orders for alert & chime
      if (!isFirstLoadRef.current) {
        const hasNewOrder = incomingOrders.some(
          (o) => !seenOrderIdsRef.current.has(o.id) && o.status === "pending"
        );
        if (hasNewOrder) {
          audioAlerts.playNewOrderChime();
        }
      }

      // Mark newly seen orders
      const updatedList = incomingOrders.map((o) => ({
        ...o,
        isNew: !isFirstLoadRef.current && !seenOrderIdsRef.current.has(o.id) && o.status === "pending",
      }));

      // Update seen cache
      incomingOrders.forEach((o) => seenOrderIdsRef.current.add(o.id));
      isFirstLoadRef.current = false;

      setOrders(updatedList);
      if (data.summary) {
        setSummary(data.summary);
      }
      setIsConnected(true);
      setLastRefreshed(new Date());
    } catch {
      setIsConnected(false);
    }
  }, [router]);

  // Fetch history orders when history tab is active
  const fetchHistoryOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/kitchen/orders?view=history", {
        headers: { "Cache-Control": "no-cache" },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setHistoryOrders(data.orders || []);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Polling loop (every 2.5 seconds)
  useEffect(() => {
    fetchQueueOrders();
    const interval = setInterval(() => {
      fetchQueueOrders();
      if (activeTab === "history") {
        fetchHistoryOrders();
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [fetchQueueOrders, fetchHistoryOrders, activeTab]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await fetchQueueOrders();
    if (activeTab === "history") await fetchHistoryOrders();
    setIsRefreshing(false);
  };

  const handleUpdateStatus = async (orderNumber: string, nextStatus: string, reason?: string) => {
    setActionError(null);
    try {
      const res = await fetch(`/api/kitchen/orders/${encodeURIComponent(orderNumber)}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-qrder-staff": "1", // CSRF verification header
        },
        body: JSON.stringify({ nextStatus, reason }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update order status");
      }

      // Immediate refresh of queue
      await fetchQueueOrders();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error updating order";
      setActionError(message);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/kitchen/auth/logout", { method: "POST" });
    } finally {
      router.push("/kitchen/login");
    }
  };

  // Filter queue orders if a summary card is selected
  const displayedOrders = orders.filter((o) => {
    if (!activeFilter) return true;
    return o.status === activeFilter;
  });

  return (
    <div className="min-h-screen bg-[#faf9f6] flex flex-col text-gray-900">

      <BrandColorBar height="h-1" />
      {/* Main Kitchen Header */}
      <header className="bg-[#45030e] text-white border-b border-white/10 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Logo & Kitchen Identity */}
            <div className="flex items-center gap-3">
              <div className="bg-[#4C0012] px-2 py-1 rounded-xl shrink-0">
                <Image
                  src="/images/QRder_logo.png"
                  alt="QRDER"
                  width={90}
                  height={40}
                  className="h-7 w-auto object-contain rounded-md"
                  priority
                />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-1.5">
                    <ChefHat className="w-5 h-5 text-[#00c853]" />
                    Kitchen orders
                  </h1>
                </div>
                <div className="flex items-center gap-2 text-xs text-white/70 mt-0.5">
                  <span className="font-semibold text-white/90">Technopreneurship Demo</span>
                  <span>•</span>
                  <span>{currentTime || "Loading time..."}</span>
                </div>
              </div>
            </div>

            {/* Controls, Audio Toggle, Connection, Staff Logout */}
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-between md:justify-end">
              {/* Connection Status Pill */}
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                  isConnected
                    ? "bg-emerald-950/80 text-emerald-300 border-emerald-500/40"
                    : "bg-red-950/80 text-red-300 border-red-500/40 animate-pulse"
                }`}
              >
                {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span>{isConnected ? "Connected" : "Disconnected"}</span>
              </div>

              {/* Audio Alerts Toggle */}
              <button
                onClick={handleToggleAudio}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  audioEnabled
                    ? "bg-amber-400 text-gray-950 border-amber-300"
                    : "bg-white/10 text-white/80 border-white/20 hover:bg-white/20"
                }`}
                title="Toggle Web Audio chime alerts for incoming orders"
              >
                {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{audioEnabled ? "Sound On" : "Sound Off"}</span>
              </button>

              {/* Manual Refresh */}
              <button
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                title="Force refresh queue"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
              </button>

              {/* Staff Profile & Logout */}
              <div className="flex items-center gap-2 pl-2 border-l border-white/20">
                <span className="text-xs font-semibold text-white/90 hidden sm:inline">
                  {initialStaff.displayName}
                </span>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/10 hover:bg-red-500/80 text-white text-xs font-bold transition-colors cursor-pointer"
                  title="Staff Logout"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Disconnection Warning Banner */}
      {!isConnected && (
        <div className="bg-red-600 text-white text-xs font-bold py-2 px-4 text-center flex items-center justify-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>Connection lost. Reconnecting…</span>
        </div>
      )}

      {/* Action Error Banner */}
      {actionError && (
        <div className="bg-red-100 border-b border-red-200 text-red-900 text-xs font-bold py-2.5 px-4 text-center flex items-center justify-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600" />
          <span>{actionError}</span>
          <button
            onClick={() => setActionError(null)}
            className="ml-2 text-xs underline text-red-700 hover:text-red-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Dashboard Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex-1 w-full space-y-6">
        {/* Real-time Order Summary Counters */}
        <section>
          <KitchenSummaryCards
            summary={summary}
            activeFilter={activeFilter}
            onSelectFilter={setActiveFilter}
          />
        </section>

        {/* Tab Switcher & Active Controls */}
        <section className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-gray-200/80 pb-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-gray-100 p-1">
            <button
              onClick={() => setActiveTab("queue")}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "queue"
                  ? "bg-[#45030e] text-white shadow-xs"
                  : "text-gray-700 hover:text-gray-950"
              }`}
            >
              <Inbox className="w-4 h-4" />
              <span>Queue ({orders.length})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab("history");
                fetchHistoryOrders();
              }}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "history"
                  ? "bg-[#45030e] text-white shadow-xs"
                  : "text-gray-700 hover:text-gray-950"
              }`}
            >
              <History className="w-4 h-4" />
              <span>History</span>
            </button>

            <Link
              href="/kitchen/tables"
              className="px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 text-gray-700 hover:text-gray-950 hover:bg-white/60"
            >
              <QrCode className="w-4 h-4 text-[#00c853]" />
              <span>Table QR codes</span>
            </Link>

            <Link
              href="/kitchen/payments"
              className="px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 text-gray-700 hover:text-gray-950 hover:bg-white/60"
            >
              <Banknote className="w-4 h-4 text-amber-600" />
              <span>Cashier</span>
            </Link>
          </div>

          <div className="text-xs font-semibold text-gray-500 flex items-center gap-2">
            {activeFilter && (
              <button
                onClick={() => setActiveFilter(null)}
                className="text-xs text-[#45030e] font-bold hover:underline"
              >
                Clear filter ({activeFilter})
              </button>
            )}
            <span>
              Updated {lastRefreshed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
          </div>
        </section>

        {/* Tab 1: Live Kitchen Queue */}
        {activeTab === "queue" && (
          <section>
            {displayedOrders.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-3xl border border-gray-200 p-8 shadow-xs">
                <div className="w-16 h-16 rounded-full bg-emerald-50 text-[#00c853] flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-base font-bold text-gray-900">No active orders</h3>
                <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                  {activeFilter
                    ? `No orders matching status '${activeFilter}'.`
                    : "New orders will appear here."}
                </p>
                {activeFilter && (
                  <button
                    onClick={() => setActiveFilter(null)}
                    className="mt-4 px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700"
                  >
                    View All Active Orders
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {displayedOrders.map((order) => (
                  <KitchenOrderCard
                    key={order.id}
                    order={order}
                    onUpdateStatus={handleUpdateStatus}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Tab 2: Order History */}
        {activeTab === "history" && (
          <section>
            <KitchenHistoryTab orders={historyOrders} />
          </section>
        )}
      </main>
    </div>
  );
};
