import { NextRequest, NextResponse } from "next/server";
import { getStaffSessionFromRequest, verifyCsrf } from "@/lib/auth/kitchen";
import { getDb } from "@/lib/db";
import {
  getPaymentByOrderId,
  updatePaymentStatus,
} from "@/lib/db/payments";

interface RouteProps {
  params: Promise<{
    orderNumber: string;
  }>;
}

export async function POST(request: NextRequest, { params }: RouteProps) {
  // 1. Authenticate Staff
  const session = getStaffSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Staff login required." },
      { status: 401 }
    );
  }

  // 2. CSRF Protection
  if (!verifyCsrf(request)) {
    return NextResponse.json(
      { success: false, error: "Forbidden: CSRF check failed" },
      { status: 403 }
    );
  }

  // 3. Role-Based Access Control (RBAC):
  // Only authorized cashier-equivalent, manager, or admin roles may confirm demo cash receipt.
  const allowedRoles = ["manager", "admin", "cashier"];
  if (!allowedRoles.includes(session.user.role)) {
    return NextResponse.json(
      {
        success: false,
        error: `Forbidden: Staff with role '${session.user.role}' cannot record cash receipts. Authorized roles: [${allowedRoles.join(", ")}].`,
      },
      { status: 403 }
    );
  }

  const { orderNumber } = await params;
  const decodedOrderNumber = decodeURIComponent(orderNumber);

  const db = getDb();

  // 4. Find order belonging to this restaurant
  const order = db.prepare(`
    SELECT id, order_number, restaurant_id, total_centavos, status
    FROM orders
    WHERE order_number = ? AND restaurant_id = ?
  `).get(decodedOrderNumber, session.restaurantId) as {
    id: string;
    order_number: string;
    restaurant_id: string;
    total_centavos: number;
    status: string;
  } | undefined;

  if (!order) {
    return NextResponse.json(
      { success: false, error: `Order '${decodedOrderNumber}' not found for this restaurant` },
      { status: 404 }
    );
  }

  // 5. Retrieve payment record
  const payment = getPaymentByOrderId(order.id, db);
  if (!payment) {
    return NextResponse.json(
      { success: false, error: `No payment record found for order '${decodedOrderNumber}'` },
      { status: 404 }
    );
  }

  // 6. Idempotency Check: if already confirmed, return success gracefully
  if (payment.status === "demo_cash_received") {
    return NextResponse.json({
      success: true,
      message: `Demo cash receipt for order '${decodedOrderNumber}' is already recorded`,
      payment,
      orderNumber: order.order_number,
    });
  }

  // Validate that current status is awaiting_counter
  if (payment.status !== "awaiting_counter") {
    return NextResponse.json(
      {
        success: false,
        error: `Cannot record demo cash: payment is currently in '${payment.status}' state`,
      },
      { status: 400 }
    );
  }

  // 7. Update status to demo_cash_received with staff actor attribution
  try {
    const updatedPayment = updatePaymentStatus(
      {
        paymentId: payment.id,
        nextStatus: "demo_cash_received",
        actor: `staff:${session.user.username}`,
        remarks: `Demonstration cash receipt recorded by ${session.user.displayName} (${session.user.role})`,
      },
      db
    );

    return NextResponse.json({
      success: true,
      message: `Demonstration cash receipt recorded for order '${decodedOrderNumber}'`,
      payment: updatedPayment,
      orderNumber: order.order_number,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to record demo cash receipt";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
