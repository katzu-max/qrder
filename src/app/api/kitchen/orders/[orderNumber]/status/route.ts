import { NextRequest, NextResponse } from "next/server";
import { getStaffSessionFromRequest, verifyCsrf } from "@/lib/auth/kitchen";
import { getDb } from "@/lib/db";
import { getPaymentByOrderId } from "@/lib/db/payments";
import crypto from "crypto";

interface RouteProps {
  params: Promise<{
    orderNumber: string;
  }>;
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed"],
  completed: [],
  cancelled: [],
};

export async function PATCH(request: NextRequest, { params }: RouteProps) {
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

  const { orderNumber } = await params;
  const decodedOrderNumber = decodeURIComponent(orderNumber);

  let body: { nextStatus?: string; reason?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const { nextStatus, reason } = body;
  if (!nextStatus) {
    return NextResponse.json(
      { success: false, error: "nextStatus is required" },
      { status: 400 }
    );
  }

  const db = getDb();
  const restaurantId = session.restaurantId;

  // 3. Retrieve current order row (excluding tracking_token)
  const currentOrder = db.prepare(`
    SELECT id, order_number, restaurant_id, status, table_number, service_mode, subtotal_centavos, total_centavos, created_at, updated_at
    FROM orders
    WHERE order_number = ? AND restaurant_id = ?
  `).get(decodedOrderNumber, restaurantId) as {
    id: string;
    order_number: string;
    restaurant_id: string;
    status: string;
    table_number: string | null;
    service_mode: string;
    subtotal_centavos: number;
    total_centavos: number;
    created_at: string;
    updated_at: string;
  } | undefined;

  if (!currentOrder) {
    return NextResponse.json(
      { success: false, error: `Order '${decodedOrderNumber}' not found for this restaurant` },
      { status: 404 }
    );
  }

  // 4. Idempotency Check: if order is already at nextStatus, return success gracefully
  if (currentOrder.status === nextStatus) {
    return NextResponse.json({
      success: true,
      message: `Order '${decodedOrderNumber}' is already in '${nextStatus}' status`,
      order: {
        id: currentOrder.id,
        orderNumber: currentOrder.order_number,
        restaurantId: currentOrder.restaurant_id,
        status: currentOrder.status,
        tableNumber: currentOrder.table_number,
        serviceMode: currentOrder.service_mode,
        totalPesos: currentOrder.total_centavos / 100,
        updatedAt: currentOrder.updated_at,
      },
    });
  }

  // 5. Validate Transition
  const allowed = VALID_TRANSITIONS[currentOrder.status] || [];
  if (!allowed.includes(nextStatus)) {
    return NextResponse.json(
      {
        success: false,
        error: `Invalid status transition from '${currentOrder.status}' to '${nextStatus}'. Permitted transitions: [${allowed.join(", ")}]`,
      },
      { status: 400 }
    );
  }

  // Cancellation requires a reason
  if (nextStatus === "cancelled" && (!reason || reason.trim().length === 0)) {
    return NextResponse.json(
      { success: false, error: "A cancellation reason is required to cancel an order" },
      { status: 400 }
    );
  }

  // 5.1 Enforce Milestone 5 Server-Side Payment Gate:
  // For newly created orders with a payment record, prevent the kitchen from accepting
  // (pending -> confirmed) until the required simulated payment step is complete.
  // Legacy orders without payment records are permitted to proceed seamlessly.
  if (currentOrder.status === "pending" && nextStatus === "confirmed") {
    const payment = getPaymentByOrderId(currentOrder.id, db);
    if (payment) {
      const isPaid = payment.status === "simulated_paid" || payment.status === "demo_cash_received";
      if (!isPaid) {
        let paymentDesc = "pending payment";
        if (payment.status === "awaiting_counter") paymentDesc = "cash payment at counter";
        if (payment.status === "awaiting_demo_payment") paymentDesc = "simulated e-wallet payment";
        if (payment.status === "demo_failed") paymentDesc = "failed demo payment";
        if (payment.status === "demo_cancelled") paymentDesc = "cancelled demo payment";

        return NextResponse.json(
          {
            success: false,
            error: `Cannot accept order '${decodedOrderNumber}': awaiting ${paymentDesc}. Payment status is '${payment.status}'.`,
          },
          { status: 400 }
        );
      }
    }
  }

  // 6. Execute atomic update with optimistic concurrency control
  const remarksText =
    reason?.trim() ||
    `Order status changed from ${currentOrder.status} to ${nextStatus} by ${session.user.displayName}`;

  try {
    const updateTransaction = db.transaction(() => {
      // Optimistic concurrency check: only update if status matches currentOrder.status
      const updateResult = db.prepare(`
        UPDATE orders
        SET status = ?, updated_at = datetime('now', 'localtime')
        WHERE id = ? AND status = ?
      `).run(nextStatus, currentOrder.id, currentOrder.status);

      if (updateResult.changes === 0) {
        throw new Error("CONFLICT");
      }

      // Record in order_status_history
      db.prepare(`
        INSERT INTO order_status_history (
          id, order_id, previous_status, new_status, changed_by, remarks
        ) VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        currentOrder.id,
        currentOrder.status,
        nextStatus,
        `staff:${session.user.username}`,
        remarksText
      );

      return {
        id: currentOrder.id,
        orderNumber: currentOrder.order_number,
        previousStatus: currentOrder.status,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
    });

    const result = updateTransaction();

    return NextResponse.json({
      success: true,
      message: `Order '${decodedOrderNumber}' status successfully updated to '${nextStatus}'`,
      order: result,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === "CONFLICT") {
      // Concurrently modified by another user
      const latest = db.prepare("SELECT status FROM orders WHERE id = ?").get(currentOrder.id) as { status: string };
      return NextResponse.json(
        {
          success: false,
          error: `Concurrent modification detected. Order has already been updated to '${latest?.status || "unknown"}' by another staff member.`,
        },
        { status: 409 }
      );
    }

    const message = err instanceof Error ? err.message : "Failed to update order status";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
