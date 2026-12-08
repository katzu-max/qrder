"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  Smartphone,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Loader2,
  Lock,
  ArrowLeft,
} from "lucide-react";
import { BrandColorBar } from "@/components/brand/BrandColorBar";
import { OrderRecord } from "@/lib/db/orders";
import { PaymentRecord } from "@/lib/db/payments";

interface SimulatedPaymentClientProps {
  orderNumber: string;
  initialToken?: string;
}

export const SimulatedPaymentClient: React.FC<SimulatedPaymentClientProps> = ({
  orderNumber,
  initialToken,
}) => {
  const router = useRouter();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simulationResult, setSimulationResult] = useState<"success" | "fail" | "cancel" | null>(
    null
  );

  const token =
    initialToken ||
    (typeof window !== "undefined"
      ? localStorage.getItem(`qrder_token_${orderNumber}`) || ""
      : "");

  // Load order and payment details
  useEffect(() => {
    async function fetchOrder() {
      if (!token) {
        setError("Guest authorization token is missing. Cannot verify order access.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const res = await fetch(
          `/api/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`,
          { headers: { "Cache-Control": "no-cache" } }
        );
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load order details");
        }

        setOrder(data.order);
        setPayment(data.order.payment || null);

        // If already paid, set result to success
        if (data.order.payment?.status === "simulated_paid") {
          setSimulationResult("success");
        } else if (data.order.payment?.status === "demo_failed") {
          setSimulationResult("fail");
        } else if (data.order.payment?.status === "demo_cancelled") {
          setSimulationResult("cancel");
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error retrieving order details");
      } finally {
        setLoading(false);
      }
    }

    fetchOrder();
  }, [orderNumber, token]);

  const handleSimulate = async (action: "success" | "fail" | "cancel") => {
    if (processing || !token) return;
    setProcessing(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderNumber)}/payment/simulate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, action }),
        }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to process simulation");
      }

      setPayment(data.payment);
      setSimulationResult(action);

      // If success, auto-navigate to tracking after a short confirmation pause
      if (action === "success") {
        setTimeout(() => {
          router.push(
            `/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`
          );
        }, 1500);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Simulation request failed");
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 border-4 border-[#45030e]/20 border-t-[#00c853] rounded-full animate-spin mb-4" />
        <h3 className="text-base font-bold text-gray-900">Loading payment…</h3>
        <p className="text-xs text-gray-500 mt-1">Order #{orderNumber}</p>
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-white rounded-3xl border border-red-200 shadow-sm text-center">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-gray-900">Payment unavailable</h3>
        <p className="text-xs text-gray-600 mt-2 leading-relaxed">{error}</p>
        <div className="mt-6">
          <Link
            href="/r/demo-cafe/t/table-05"
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#45030e] hover:bg-[#5a0715] inline-block"
          >
            Return to Menu
          </Link>
        </div>
      </div>
    );
  }

  const methodName =
    payment?.method === "gcash_demo"
      ? "GCash Demo"
      : payment?.method === "maya_demo"
      ? "Maya Demo"
      : "Cash at Counter Demo";

  return (
    <div className="max-w-md mx-auto px-4 py-8 space-y-6">
      {/* Return to Order Tracking Link */}
      <div className="flex items-center justify-between">
        <Link
          href={`/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Order Tracking</span>
        </Link>
        <span className="text-[11px] font-semibold text-gray-400">Order #{orderNumber}</span>
      </div>

      {/* Main Simulation Container */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-lg overflow-hidden">
        <BrandColorBar height="h-2" />

        {/* Prominent Academic Simulation Disclaimer Banner */}
        <div className="p-4 bg-amber-500 text-gray-950 border-b border-amber-600 flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5 text-gray-950" />
          <div>
            <span className="text-xs font-black uppercase tracking-wider block">
              Simulation Only — No Real Money Transferred
            </span>
            <p className="text-[11px] font-semibold text-gray-950/80 mt-0.5 leading-snug">
              This is an academic demonstration of an alternative fast-food ordering system. No real
              financial transaction occurs, and no account details, PINs, or OTPs are collected.
            </p>
          </div>
        </div>

        {/* Payment Simulation Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Header & Method */}
          <div className="text-center space-y-1">
            <div className="w-14 h-14 rounded-2xl bg-[#45030e] text-white flex items-center justify-center mx-auto mb-3 shadow-md">
              <Smartphone className="w-7 h-7" />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#45030e] bg-[#fdf2f4] px-3 py-1 rounded-full border border-[#f43f5e]/20 inline-block">
              {methodName}
            </span>
            <h1 className="text-2xl font-black text-gray-900 pt-1">Demo checkout</h1>
            <p className="text-xs text-gray-500">No money will be collected.</p>
          </div>

          {/* Amount Due Card */}
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 text-center space-y-1">
            <span className="text-xs font-semibold text-gray-500">Order total</span>
            <div className="text-3xl font-black text-[#45030e]">
              ₱{order?.totalPesos.toFixed(2) || "0.00"}
            </div>
            {payment?.demonstrationReference && (
              <p className="text-[11px] font-mono text-gray-500 pt-1">
                Ref: <span className="font-bold text-gray-800">{payment.demonstrationReference}</span>
              </p>
            )}
          </div>

          {/* Current State Messages */}
          {simulationResult === "success" && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-black block">Demo payment confirmed</span>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  Returning to your order status…
                </p>
              </div>
            </div>
          )}

          {simulationResult === "fail" && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 flex items-start gap-3">
              <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-black block">Simulated Payment Declined / Failed</span>
                <p className="text-[11px] text-rose-800 mt-0.5">
                  Try the demo payment again or choose another method.
                </p>
              </div>
            </div>
          )}

          {simulationResult === "cancel" && (
            <div className="p-4 rounded-2xl bg-gray-100 border border-gray-300 text-gray-900 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-gray-600 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-black block">Simulation Cancelled</span>
                <p className="text-[11px] text-gray-700 mt-0.5">
                  Payment simulation was cancelled by the customer.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          {/* Action Controls */}
          {simulationResult !== "success" ? (
            <div className="space-y-3 pt-2">
              <button
                type="button"
                disabled={processing}
                onClick={() => handleSimulate("success")}
                className="w-full py-3.5 px-4 rounded-2xl bg-[#00c853] hover:bg-[#00b248] text-gray-950 font-black text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99] disabled:opacity-60"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing Simulation...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Simulate Successful Payment</span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleSimulate("fail")}
                  className="py-2.5 px-3 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Simulate Failure</span>
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleSimulate("cancel")}
                  className="py-2.5 px-3 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-gray-500" />
                  <span>Cancel Simulation</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-2">
              <Link
                href={`/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`}
                className="w-full py-3.5 px-4 rounded-2xl bg-[#45030e] hover:bg-[#5a0715] text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition-all text-center"
              >
                <span>View Order Status in Kitchen</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {/* Educational Note */}
          <div className="pt-4 border-t border-gray-100 text-center space-y-1 text-[11px] text-gray-400">
            <p className="flex items-center justify-center gap-1">
              <Lock className="w-3 h-3" />
              <span>Protected with 32-character guest tracking token</span>
            </p>
            <p>QRDER academic prototype</p>
          </div>
        </div>
      </div>
    </div>
  );
};
