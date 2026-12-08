"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { AlertTriangle, BellRing, RefreshCw } from "lucide-react";
import type { OrderRecord } from "@/lib/db/orders";
import type { PaymentStatus } from "@/lib/db/payments";
import {
  isVibrationSupported,
  isAudioSupported,
  unlockAudioContext,
  triggerVibration,
  stopVibration,
  playBuzzerSound,
  getBuzzerStorageKeys,
} from "@/lib/buzzer";

interface OrderConfirmationClientProps {
  orderNumber: string;
  initialToken?: string;
}

const orderStatuses: Record<OrderRecord["status"], { title: string; description: string }> = {
  pending: { title: "Order received", description: "The kitchen will accept your order shortly." },
  confirmed: { title: "Order accepted", description: "The kitchen will start preparing your order soon." },
  preparing: { title: "Preparing your order", description: "We’ll let you know here when it’s ready." },
  ready: { title: "Your order is ready", description: "" },
  completed: { title: "Order completed", description: "Thanks for ordering with QRDER." },
  cancelled: { title: "Order cancelled", description: "Please ask at the counter if you need help." },
};

const paymentStatuses: Record<PaymentStatus, string> = {
  awaiting_counter: "Pay at counter",
  awaiting_demo_payment: "Awaiting payment",
  simulated_paid: "Paid",
  demo_cash_received: "Cash recorded",
  demo_failed: "Failed",
  demo_cancelled: "Cancelled",
};

export const OrderConfirmationClient: React.FC<OrderConfirmationClientProps> = ({
  orderNumber,
  initialToken,
}) => {
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState("");
  const [isPolling, setIsPolling] = useState(true);

  // Smartphone Digital Buzzer State
  const [buzzerEnabled, setBuzzerEnabled] = useState(false);
  const [buzzerAcknowledged, setBuzzerAcknowledged] = useState(false);
  const [vibrationSupported, setVibrationSupported] = useState(false);
  const [audioSupported, setAudioSupported] = useState(false);
  const [testBuzzerFeedback, setTestBuzzerFeedback] = useState<string | null>(null);

  const buzzerEnabledRef = useRef(buzzerEnabled);
  const hasBuzzedRef = useRef(false);
  const tokenRef = useRef<string | null>(null);
  const readyDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = readyDialogRef.current;
    if (order?.status === "ready" && !buzzerAcknowledged) {
      if (dialog && !dialog.open) dialog.showModal();
    } else if (dialog?.open) {
      dialog.close();
    }
  }, [order?.status, buzzerAcknowledged]);

  useEffect(() => {
    buzzerEnabledRef.current = buzzerEnabled;
  }, [buzzerEnabled]);

  // Check device capabilities and load stored buzzer preferences on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      setVibrationSupported(isVibrationSupported());
      setAudioSupported(isAudioSupported());

      try {
        const keys = getBuzzerStorageKeys(orderNumber);
        const savedEnabled = localStorage.getItem(keys.enabledKey);
        if (savedEnabled === "true") {
          setBuzzerEnabled(true);
          buzzerEnabledRef.current = true;
        }
        const savedAck = localStorage.getItem(keys.acknowledgedKey);
        if (savedAck === "true") {
          setBuzzerAcknowledged(true);
        }
        const savedFired = localStorage.getItem(keys.buzzedKey);
        if (savedFired === "true") {
          hasBuzzedRef.current = true;
        }
      } catch {
        // ignore
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [orderNumber]);

  useEffect(() => {
    let isCancelled = false;

    async function fetchOrder(isInitial = false) {
      // Determine token: from ref, query param, or localStorage
      let token = tokenRef.current || initialToken;
      if (!token && typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem(`qrder_token_${orderNumber}`);
          if (stored) token = stored;
        } catch {
          // ignore
        }
      }

      if (!token) {
        if (!isCancelled) {
          setError("Open the original tracking link to view this order.");
          setLoading(false);
        }
        return;
      }

      tokenRef.current = token;

      // Save token for future return visits
      try {
        localStorage.setItem(`qrder_token_${orderNumber}`, token);
      } catch {
        // ignore
      }

      try {
        if (isInitial) setLoading(true);
        const res = await fetch(
          `/api/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`,
          { headers: { "Cache-Control": "no-cache" } }
        );
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to retrieve order details");
        }

        if (!isCancelled) {
          setOrder(data.order);

          // Digital Buzzer Trigger: Fires exactly once when order reaches 'ready' status
          if (data.order.status === "ready") {
            const keys = getBuzzerStorageKeys(orderNumber);
            const alreadyFired =
              hasBuzzedRef.current ||
              (typeof window !== "undefined" && localStorage.getItem(keys.buzzedKey) === "true");

            if (!alreadyFired) {
              hasBuzzedRef.current = true;
              try {
                localStorage.setItem(keys.buzzedKey, "true");
              } catch {
                // ignore
              }

              if (buzzerEnabledRef.current) {
                playBuzzerSound();
                triggerVibration([300, 150, 300, 150, 500]);
              }
            }
          }

          // If order is completed or cancelled, we can stop active rapid polling
          if (["completed", "cancelled"].includes(data.order.status)) {
            setIsPolling(false);
          }
        }
      } catch (err: unknown) {
        if (!isCancelled && isInitial) {
          setError(err instanceof Error ? err.message : "Error loading order");
        }
      } finally {
        if (!isCancelled && isInitial) {
          setLoading(false);
        }
      }
    }

    // Initial load
    fetchOrder(true);

    // Live polling loop (every 2.5 seconds)
    const pollInterval = setInterval(() => {
      if (!isCancelled && isPolling) {
        fetchOrder(false);
      }
    }, 2500);

    return () => {
      isCancelled = true;
      clearInterval(pollInterval);
    };
  }, [orderNumber, initialToken, isPolling]);

  const handleCopyLink = async () => {
    const url = new URL(window.location.href);
    if (tokenRef.current) url.searchParams.set("token", tokenRef.current);

    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setManualLink(url.href);
    }
  };

  const handleEnableBuzzer = () => {
    unlockAudioContext();
    setBuzzerEnabled(true);
    buzzerEnabledRef.current = true;
    try {
      const keys = getBuzzerStorageKeys(orderNumber);
      localStorage.setItem(keys.enabledKey, "true");
    } catch {
      // ignore
    }
    // Subtle audio feedback upon user opt-in
    playBuzzerSound();
    if (isVibrationSupported()) {
      triggerVibration([120]);
    }
    setTestBuzzerFeedback("Order-ready alerts are on.");
    setTimeout(() => setTestBuzzerFeedback(null), 3000);
  };

  const handleDisableBuzzer = () => {
    setBuzzerEnabled(false);
    buzzerEnabledRef.current = false;
    try {
      const keys = getBuzzerStorageKeys(orderNumber);
      localStorage.setItem(keys.enabledKey, "false");
    } catch {
      // ignore
    }
    stopVibration();
    setTestBuzzerFeedback("Order-ready alerts are off.");
    setTimeout(() => setTestBuzzerFeedback(null), 2500);
  };

  const handleTestBuzzer = () => {
    unlockAudioContext();
    playBuzzerSound();
    const vibSuccess = triggerVibration([300, 150, 300, 150, 500]);
    setTestBuzzerFeedback(
      vibSuccess
        ? "Vibration test sent."
        : "Sound test sent."
    );
    setTimeout(() => setTestBuzzerFeedback(null), 3500);
  };

  const handleAcknowledge = () => {
    stopVibration();
    setBuzzerAcknowledged(true);
    try {
      const keys = getBuzzerStorageKeys(orderNumber);
      localStorage.setItem(keys.acknowledgedKey, "true");
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 border-4 border-[#45030e]/20 border-t-[#00c853] rounded-full animate-spin mb-4" />
        <h3 className="text-base font-bold text-gray-900">Loading your order…</h3>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-white rounded-3xl border border-red-200 shadow-sm text-center">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-gray-900">Couldn’t open this order</h3>
        <p className="text-xs text-gray-600 mt-2 leading-relaxed">{error}</p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            onClick={() => window.location.reload()}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-[#45030e] bg-[#fdf2f4] hover:bg-[#fae1e5] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
          <Link
            href="/r/demo-cafe/t/table-05"
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#45030e] hover:bg-[#5a0715] transition-colors"
          >
            Back to menu
          </Link>
        </div>
      </div>
    );
  }

  const paymentPage = `/orders/${encodeURIComponent(order.orderNumber)}/payment?token=${encodeURIComponent(order.trackingToken)}`;
  const menuPage = `/r/${encodeURIComponent(order.restaurantId)}/t/table-${encodeURIComponent(order.tableNumber ?? "05")}`;
  const ready = order.status === "ready";
  const active = !ready && order.status !== "completed" && order.status !== "cancelled";
  const status = orderStatuses[order.status];
  const delivery = order.serviceMode === "dine_in_table";
  const pickupInstruction = delivery
    ? order.tableNumber
      ? `Stay at Table ${order.tableNumber}. We’ll bring your order to you.`
      : "Stay at your table. We’ll bring your order to you."
    : "Show your order number at the pickup counter.";
  const payment = order.payment;

  return (
    <div className="mx-auto max-w-[40rem] space-y-4 px-4 py-6 sm:py-10">
      <dialog
        ref={readyDialogRef}
        onCancel={handleAcknowledge}
        aria-labelledby="ready-title"
        aria-describedby="ready-instruction"
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-emerald-300 bg-white p-6 text-gray-900 shadow-xl backdrop:bg-[#2a0208]/65"
      >
        <BellRing className="mb-4 size-7 text-emerald-900" aria-hidden="true" />
        <h2 id="ready-title" className="qrder-display text-[2rem] leading-tight text-emerald-900">
          Your order is ready
        </h2>
        <p className="mt-2 font-mono text-lg font-semibold">{order.orderNumber}</p>
        <p id="ready-instruction" className="mt-2 text-sm leading-relaxed text-gray-700">{pickupInstruction}</p>
        <button
          type="button"
          onClick={handleAcknowledge}
          className="mt-6 min-h-11 w-full cursor-pointer rounded-lg bg-[var(--brand-strip-green)] px-4 text-sm font-semibold text-gray-950 hover:bg-[#00b248] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          Got it
        </button>
      </dialog>

      <section aria-live="polite" className={`rounded-xl border p-5 sm:p-7 ${ready ? "border-emerald-200 bg-emerald-50" : "border-gray-200 bg-white"}`}>
        <p className="font-mono text-sm font-semibold text-gray-600">Order {order.orderNumber}</p>
        <h1 className={`qrder-display mt-2 text-4xl leading-tight sm:text-5xl ${ready ? "text-emerald-900" : "text-[#45030e]"}`}>
          {status.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-gray-700">
          {ready ? pickupInstruction : payment?.status === "awaiting_counter" && active
            ? "Show your order number at the counter to complete the demo checkout."
            : status.description}
        </p>
        {(isPolling && active) && (
          <p className="mt-4 flex items-center gap-2 text-xs font-medium text-gray-600">
            <span className="size-1.5 rounded-full bg-[var(--brand-strip-green)]" aria-hidden="true" /> Updates automatically
          </p>
        )}
      </section>

      {active && (
        <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6" aria-labelledby="pickup-alert-title">
          <div className="flex items-start gap-3">
            <BellRing className="mt-0.5 size-5 shrink-0 text-[#45030e]" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="pickup-alert-title" className="font-semibold text-gray-900">Order-ready alert</h2>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">
                Keep this page open. {audioSupported
                  ? vibrationSupported
                    ? "Your phone can play a sound and vibrate when your order is ready."
                    : "Your phone can play a sound when your order is ready."
                  : vibrationSupported
                    ? "Your phone can vibrate when your order is ready."
                    : "This page will show when your order is ready."}
              </p>
            </div>
          </div>
          {(audioSupported || vibrationSupported) && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={buzzerEnabled ? handleDisableBuzzer : handleEnableBuzzer}
                aria-pressed={buzzerEnabled}
                className="min-h-11 cursor-pointer rounded-lg border border-[#45030e] px-4 text-sm font-semibold text-[#45030e] hover:bg-[#fdf2f4] focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-gray-300"
              >
                {buzzerEnabled ? "Turn off alerts" : "Turn on alerts"}
              </button>
              {buzzerEnabled && (
                <button type="button" onClick={handleTestBuzzer} className="min-h-11 cursor-pointer rounded-lg px-3 text-sm font-semibold text-[#45030e] hover:bg-[#fdf2f4] focus-visible:outline-2">
                  Test alert
                </button>
              )}
            </div>
          )}
          {testBuzzerFeedback && <p role="status" className="mt-2 text-xs text-gray-600">{testBuzzerFeedback}</p>}
        </section>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6" aria-labelledby="receipt-title">
        <h2 id="receipt-title" className="text-lg font-semibold text-gray-900">Order summary</h2>
        <p className="mt-1 text-sm text-gray-600">
          {delivery ? "Table service" : order.serviceMode === "takeout" ? "Takeout" : "Counter pickup"}
          {order.tableNumber && ` · Table ${order.tableNumber}`}
        </p>

        <ul className="mt-3 divide-y divide-gray-100">
          {order.items?.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm text-gray-900">
              <div>
                <span className="mr-2 font-semibold tabular-nums text-gray-600">{item.quantity}×</span>
                <span>{item.itemName}</span>
                {item.notes && <p className="mt-1 text-xs text-gray-600">{item.notes}</p>}
              </div>
              <span className="shrink-0 font-semibold tabular-nums">₱{item.subtotalPesos.toFixed(2)}</span>
            </li>
          ))}
        </ul>
        {order.serviceFeeCentavos > 0 && (
          <div className="flex justify-between gap-3 border-t border-gray-200 py-3 text-sm text-gray-600">
            <span>Service fee</span><span className="tabular-nums">₱{(order.serviceFeeCentavos / 100).toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between gap-3 border-t border-gray-200 pt-3 font-semibold text-[#45030e]">
          <span>Total</span><span className="tabular-nums">₱{order.totalPesos.toFixed(2)}</span>
        </div>

        {payment && (
          <div className="mt-4 rounded-lg bg-gray-100 p-3 text-sm text-gray-700">
            <p className="font-semibold">Demo payment · {paymentStatuses[payment.status]}</p>
            <p className="mt-1 text-xs">
              {payment.method === "gcash_demo" ? "GCash" : payment.method === "maya_demo" ? "Maya" : "Cash at counter"}
              {" · "}{payment.demonstrationReference}
            </p>
            {active && (payment.status === "awaiting_demo_payment" || payment.status === "demo_failed") && (
              <Link href={paymentPage} className="mt-2 inline-flex min-h-11 items-center font-semibold text-[#45030e] underline underline-offset-4">
                {payment.status === "demo_failed" ? "Retry demo payment" : "Continue to demo payment"}
              </Link>
            )}
          </div>
        )}
      </section>

      {!!order.statusHistory?.length && (
        <details className="rounded-xl border border-gray-200 bg-white px-5 text-sm text-gray-700 sm:px-6">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Order activity</summary>
          <ol className="space-y-2 pb-4">
            {order.statusHistory.map((entry) => (
              <li key={entry.id} className="flex justify-between gap-3">
                <span className="capitalize">{entry.newStatus.replaceAll("_", " ")}</span>
                <time className="shrink-0 text-xs text-gray-600" dateTime={entry.createdAt}>
                  {new Date(entry.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </time>
              </li>
            ))}
          </ol>
        </details>
      )}

      <div className="flex flex-wrap justify-between gap-3 px-1">
        <Link href={menuPage} className="inline-flex min-h-11 items-center text-sm font-semibold text-[#45030e] hover:underline">Back to menu</Link>
        <button type="button" onClick={handleCopyLink} className="min-h-11 cursor-pointer text-sm font-semibold text-[#45030e] hover:underline">
          {copied ? "Link copied" : "Copy tracking link"}
        </button>
      </div>
      {manualLink && (
        <label className="block text-sm text-gray-700">
          Select and copy this link
          <input readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()} className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm" />
        </label>
      )}
    </div>
  );
};
