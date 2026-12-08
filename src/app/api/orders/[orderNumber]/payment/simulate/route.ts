import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  getPaymentByOrderId,
  updatePaymentStatus,
  PaymentStatus,
} from "@/lib/db/payments";

interface RouteProps {
  params: Promise<{
    orderNumber: string;
  }>;
}

export async function POST(request: NextRequest, { params }: RouteProps) {
  try {
    const { orderNumber } = await params;
    const decodedOrderNumber = decodeURIComponent(orderNumber);

    let body: { token?: string; action?: "success" | "fail" | "cancel" };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const { token, action } = body;

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Order tracking token is required for payment simulation" },
        { status: 401 }
      );
    }

    if (!action || !["success", "fail", "cancel"].includes(action)) {
      return NextResponse.json(
        { success: false, error: "Invalid action. Permitted: 'success', 'fail', 'cancel'" },
        { status: 400 }
      );
    }

    const db = getDb();

    // 1. Authorize guest order by tracking token
    const order = db.prepare(`
      SELECT id, order_number, tracking_token, total_centavos, status
      FROM orders
      WHERE order_number = ?
    `).get(decodedOrderNumber) as {
      id: string;
      order_number: string;
      tracking_token: string;
      total_centavos: number;
      status: string;
    } | undefined;

    if (!order) {
      return NextResponse.json(
        { success: false, error: `Order '${decodedOrderNumber}' not found` },
        { status: 404 }
      );
    }

    if (order.tracking_token !== token) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Invalid tracking token" },
        { status: 403 }
      );
    }

    // 2. Fetch payment record
    const payment = getPaymentByOrderId(order.id, db);
    if (!payment) {
      return NextResponse.json(
        { success: false, error: `No payment record found for order '${decodedOrderNumber}'` },
        { status: 404 }
      );
    }

    // Map action to next payment status
    let nextStatus: PaymentStatus;
    let remarks: string;
    if (action === "success") {
      nextStatus = "simulated_paid";
      remarks = "Customer confirmed demonstration payment via e-wallet simulator";
    } else if (action === "fail") {
      nextStatus = "demo_failed";
      remarks = "Customer simulated a failed payment outcome";
    } else {
      nextStatus = "demo_cancelled";
      remarks = "Customer cancelled the demonstration payment";
    }

    // 3. Atomically update payment status with idempotency
    const updatedPayment = updatePaymentStatus(
      {
        paymentId: payment.id,
        nextStatus,
        actor: "customer_simulation",
        remarks,
      },
      db
    );

    return NextResponse.json(
      {
        success: true,
        message: `Simulated payment action '${action}' processed successfully`,
        payment: updatedPayment,
        orderNumber: order.order_number,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to process payment simulation";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
