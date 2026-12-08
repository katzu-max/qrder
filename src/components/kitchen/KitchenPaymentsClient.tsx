"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
  Loader2,
  Clock,
  ShieldAlert,
  MapPin,
  LogOut,
} from "lucide-react";
import { BrandColorBar } from "@/components/brand/BrandColorBar";
import { PendingCashOrder } from "@/lib/db/payments";

interface StaffInfo {
  id: string;
  username: string;
  displayName: string;
  role: string;
  restaurantId: string;
}

interface KitchenPaymentsClientProps {
  initialStaff: StaffInfo;
}

export const KitchenPaymentsClient: React.FC<KitchenPaymentsClientProps> = ({ initialStaff }) => {
  const router = useRouter();
  const [orders, setOrders] = useState<PendingCashOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Confirmation modal state
  const [selectedOrder, setSelectedOrder] = useState<PendingCashOrder | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canConfirm = ["manager", "admin", "cashier"].includes(initialStaff.role);

  const fetchPendingCashOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/kitchen/payments", {
        headers: {
          "Cache-Control": "no-cache",
          "x-qrder-staff": "1",
        },
      });

      if (res.status === 401) {
        router.push("/kitchen/login");
        return;
      }

      if (!res.ok) throw new Error("Failed to load pending cash orders");

      const data = await res.json();
      setOrders(data.orders || []);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Error connecting to server");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPendingCashOrders();
    }, 0);
    const interval = setInterval(fetchPendingCashOrders, 3000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [fetchPendingCashOrders]);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    fetchPendingCashOrders();
  };

  const handleConfirmCash = async () => {
    if (!selectedOrder || submitting) return;
    setSubmitting(true);
    setActionError(null);

    try {
      const res = await fetch(
        `/api/kitchen/payments/${encodeURIComponent(selectedOrder.orderNumber)}/confirm-cash`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-qrder-staff": "1",
          },
        }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to record demo cash receipt");
      }

      setSuccessMessage(
        `Demo cash receipt recorded for order ${selectedOrder.orderNumber}. Kitchen can now accept this order!`
      );
      setSelectedOrder(null);
      fetchPendingCashOrders();

      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Error recording cash receipt");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/kitchen/auth/logout", {
        method: "POST",
        headers: { "x-qrder-staff": "1" },
      });
      router.push("/kitchen/login");
    } catch {
      router.push("/kitchen/login");
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] flex flex-col">
      {/* Top Staff Navigation Bar */}
      <header className="bg-[#45030e] text-white border-b border-black/10 sticky top-0 z-30 shadow-md">
        <BrandColorBar height="h-1.5" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/kitchen"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center gap-1.5 text-xs font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Kitchen Queue</span>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-black tracking-tight">Staff Cashier Counter</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400 text-gray-950 uppercase tracking-wider">
                  Demo
                </span>
              </div>
              <p className="text-[11px] text-white/70">Record customer demonstration cash payments</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
              title="Refresh Queue"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
              <span className="hidden md:inline">Refresh</span>
            </button>

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-white/20 text-xs">
              <span className="w-2 h-2 rounded-full bg-[#00c853]" />
              <span className="font-semibold text-white/90">{initialStaff.displayName}</span>
              <span className="px-2 py-0.5 rounded-md bg-white/10 text-[10px] uppercase font-mono font-bold text-amber-200">
                {initialStaff.role}
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="p-2 rounded-xl bg-white/10 hover:bg-rose-900/60 text-white text-xs font-semibold transition-colors flex items-center gap-1"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex-1 w-full space-y-6">
        {/* Academic Simulation Notice */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-amber-950">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-bold uppercase tracking-wider block">
              Demonstration Cashier Tool (Academic Simulation)
            </span>
            <p className="text-amber-900/90 mt-0.5 leading-relaxed">
              This staff interface simulates the restaurant cashier recording cash receipts for dine-in
              and takeout orders. Confirming an order marks its payment as{" "}
              <code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-bold">
                demo_cash_received
              </code>{" "}
              in SQLite, allowing the kitchen display system to accept the order for cooking. No real
              currency is handled.
            </p>
          </div>
        </div>

        {/* Role Restriction Banner if user is kitchen-only */}
        {!canConfirm && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-950">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-bold uppercase tracking-wider block text-rose-900">
                Cash Confirmation Restricted
              </span>
              <p className="text-rose-800 mt-0.5 leading-relaxed">
                Your staff account is currently logged in with the{" "}
                <span className="font-bold underline">kitchen</span> role. Only manager or cashier
                accounts can confirm demo cash receipts. You can view pending cash orders, but action
                buttons are disabled.
              </p>
            </div>
          </div>
        )}

        {/* Feedback Messages */}
        {actionError && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{actionError}</span>
            </div>
            <button
              onClick={() => setActionError(null)}
              className="font-bold text-red-400 hover:text-red-700"
            >
              ✕
            </button>
          </div>
        )}

        {successMessage && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00c853] shrink-0" />
              <span className="font-semibold">{successMessage}</span>
            </div>
            <button
              onClick={() => setSuccessMessage(null)}
              className="font-bold text-emerald-600 hover:text-emerald-900"
            >
              ✕
            </button>
          </div>
        )}

        {/* Orders Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-gray-900 tracking-tight flex items-center gap-2">
              <Banknote className="w-5 h-5 text-[#45030e]" />
              <span>Awaiting Counter Payment ({orders.length})</span>
            </h2>
            <p className="text-xs text-gray-500">
              Orders placed by customers selecting &quot;Cash at Counter — Demo&quot;
            </p>
          </div>
        </div>

        {/* Orders List / Empty State */}
        {loading ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-gray-200">
            <Loader2 className="w-8 h-8 text-[#45030e] animate-spin mx-auto mb-3" />
            <p className="text-xs font-bold text-gray-600">Loading pending cash orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-gray-200/80 shadow-xs space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-gray-50 text-gray-400 flex items-center justify-center mx-auto">
              <Banknote className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">No Cash Payments Awaiting Confirmation</h3>
            <p className="text-xs text-gray-500 max-w-sm mx-auto">
              When diners submit orders choosing Cash at Counter, they will appear here in real-time.
            </p>
            <Link
              href="/kitchen"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#45030e] text-white text-xs font-bold hover:bg-[#5a0715] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Kitchen Queue</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orders.map((o) => (
              <div
                key={o.paymentId}
                className="bg-white rounded-2xl border border-amber-200 shadow-xs overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div className="p-5 space-y-4">
                  {/* Order Card Header */}
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full inline-block mb-1">
                        {o.demonstrationReference}
                      </span>
                      <h3 className="text-2xl font-black text-gray-900 tracking-tight">
                        {o.orderNumber}
                      </h3>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-semibold text-gray-500 block">Amount Due</span>
                      <span className="text-xl font-black text-[#45030e]">
                        ₱{o.amountPesos.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Mode & Table Info */}
                  <div className="p-2.5 rounded-xl bg-gray-50 text-xs flex items-center justify-between text-gray-700">
                    <span className="font-bold flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#45030e]" />
                      <span>
                        {o.serviceMode === "takeout"
                          ? "Take Out"
                          : o.tableNumber
                          ? `Table ${o.tableNumber}`
                          : "Dine In"}
                      </span>
                    </span>
                    <span className="text-gray-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{o.createdAt.split(" ")[1] || o.createdAt}</span>
                    </span>
                  </div>

                  {o.customerNotes && (
                    <p className="text-xs italic text-gray-600 bg-amber-50/50 p-2 rounded-lg border border-amber-100">
                      &quot;{o.customerNotes}&quot;
                    </p>
                  )}
                </div>

                {/* Card Action Footer */}
                <div className="p-4 bg-gray-50/80 border-t border-gray-100">
                  <button
                    type="button"
                    disabled={!canConfirm}
                    onClick={() => setSelectedOrder(o)}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#00c853] hover:bg-[#00b248] text-gray-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Record Demo Cash Received</span>
                  </button>
                  {!canConfirm && (
                    <p className="text-[10px] text-gray-400 text-center mt-1">
                      Requires manager or cashier login
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Confirmation Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#00c853] flex items-center justify-center mx-auto">
              <Banknote className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-lg font-black text-gray-900">Record Demo Cash Received</h3>
              <p className="text-xs text-gray-500">
                Order <span className="font-bold text-gray-900">{selectedOrder.orderNumber}</span> •{" "}
                {selectedOrder.demonstrationReference}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 text-center space-y-1">
              <span className="text-xs text-gray-500 font-semibold">Cash Amount Collected</span>
              <div className="text-2xl font-black text-[#45030e]">
                ₱{selectedOrder.amountPesos.toFixed(2)}
              </div>
            </div>

            <p className="text-[11px] text-gray-500 leading-relaxed text-center">
              Confirming this demonstration record will mark the payment as received in SQLite. The
              kitchen queue will automatically allow staff to accept and prepare this order.
            </p>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSelectedOrder(null)}
                className="py-2.5 px-3 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs hover:bg-gray-100 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmCash}
                className="py-2.5 px-3 rounded-xl bg-[#00c853] hover:bg-[#00b248] text-gray-950 font-black text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm Receipt</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
