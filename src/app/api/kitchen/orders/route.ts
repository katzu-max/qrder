import { NextRequest, NextResponse } from "next/server";
import { getStaffSessionFromRequest } from "@/lib/auth/kitchen";
import { getDb } from "@/lib/db";
import { getPaymentByOrderId } from "@/lib/db/payments";

export async function GET(request: NextRequest) {
  const session = getStaffSessionFromRequest(request);

  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Staff login required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const view = searchParams.get("view") || "active"; // "active" or "history"
  const filterStatus = searchParams.get("status"); // optional filter

  const db = getDb();
  const restaurantId = session.restaurantId;

  // 1. Calculate Summary Counts for the restaurant
  const summaryRows = db.prepare(`
    SELECT status, count(*) as count
    FROM orders
    WHERE restaurant_id = ?
    GROUP BY status
  `).all(restaurantId) as Array<{ status: string; count: number }>;

  const summary = {
    pending: 0,
    confirmed: 0,
    preparing: 0,
    ready: 0,
    completedToday: 0,
    cancelledToday: 0,
  };

  summaryRows.forEach((r) => {
    if (r.status === "pending") summary.pending = r.count;
    if (r.status === "confirmed") summary.confirmed = r.count;
    if (r.status === "preparing") summary.preparing = r.count;
    if (r.status === "ready") summary.ready = r.count;
  });

  // Completed & Cancelled for today
  const todayCounts = db.prepare(`
    SELECT status, count(*) as count
    FROM orders
    WHERE restaurant_id = ? AND date(created_at) = date('now', 'localtime')
    GROUP BY status
  `).all(restaurantId) as Array<{ status: string; count: number }>;

  todayCounts.forEach((r) => {
    if (r.status === "completed") summary.completedToday = r.count;
    if (r.status === "cancelled") summary.cancelledToday = r.count;
  });

  // 2. Fetch Orders based on view
  let statusCondition = "";
  const queryParams: unknown[] = [restaurantId];

  if (view === "history") {
    if (filterStatus && ["completed", "cancelled"].includes(filterStatus)) {
      statusCondition = "AND status = ?";
      queryParams.push(filterStatus);
    } else {
      statusCondition = "AND status IN ('completed', 'cancelled')";
    }
  } else {
    // Active orders view
    if (filterStatus && ["pending", "confirmed", "preparing", "ready"].includes(filterStatus)) {
      statusCondition = "AND status = ?";
      queryParams.push(filterStatus);
    } else {
      statusCondition = "AND status IN ('pending', 'confirmed', 'preparing', 'ready')";
    }
  }

  // Sorting rule:
  // For active view: prioritize pending -> confirmed -> preparing -> ready, and within each group, oldest first (created_at ASC)
  // For history view: newest first (created_at DESC)
  const orderByClause =
    view === "history"
      ? "ORDER BY created_at DESC"
      : `ORDER BY
          CASE status
            WHEN 'pending' THEN 1
            WHEN 'confirmed' THEN 2
            WHEN 'preparing' THEN 3
            WHEN 'ready' THEN 4
            ELSE 5
          END ASC,
          created_at ASC`;

  // Explicitly SELECT columns - NEVER select tracking_token!
  const orderRows = db.prepare(`
    SELECT
      id,
      order_number as orderNumber,
      restaurant_id as restaurantId,
      table_number as tableNumber,
      service_mode as serviceMode,
      status,
      subtotal_centavos as subtotalCentavos,
      total_centavos as totalCentavos,
      customer_notes as customerNotes,
      created_at as createdAt,
      updated_at as updatedAt
    FROM orders
    WHERE restaurant_id = ? ${statusCondition}
    ${orderByClause}
  `).all(...queryParams) as Array<{
    id: string;
    orderNumber: string;
    restaurantId: string;
    tableNumber: string | null;
    serviceMode: string;
    status: string;
    subtotalCentavos: number;
    totalCentavos: number;
    customerNotes: string | null;
    createdAt: string;
    updatedAt: string;
  }>;

  // 3. Attach line items and status history to each order
  const getItemsStmt = db.prepare(`
    SELECT
      id,
      menu_item_id as menuItemId,
      item_name as itemName,
      unit_price_centavos as unitPriceCentavos,
      quantity,
      subtotal_centavos as subtotalCentavos,
      notes
    FROM order_items
    WHERE order_id = ?
    ORDER BY id ASC
  `);

  const getHistoryStmt = db.prepare(`
    SELECT
      id,
      previous_status as previousStatus,
      new_status as newStatus,
      changed_by as changedBy,
      remarks,
      created_at as createdAt
    FROM order_status_history
    WHERE order_id = ?
    ORDER BY created_at ASC
  `);

  const orders = orderRows.map((o) => {
    const rawItems = getItemsStmt.all(o.id) as Array<{
      id: string;
      menuItemId: string;
      itemName: string;
      unitPriceCentavos: number;
      quantity: number;
      subtotalCentavos: number;
      notes: string | null;
    }>;

    const items = rawItems.map((it) => ({
      ...it,
      unitPricePesos: it.unitPriceCentavos / 100,
      subtotalPesos: it.subtotalCentavos / 100,
    }));

    const history = getHistoryStmt.all(o.id) as Array<{
      id: string;
      previousStatus: string | null;
      newStatus: string;
      changedBy: string;
      remarks: string | null;
      createdAt: string;
    }>;

    const payment = getPaymentByOrderId(o.id, db);
    const isPaid = payment
      ? payment.status === "simulated_paid" || payment.status === "demo_cash_received"
      : true; // Legacy order with no payment record is treated as allowed

    return {
      ...o,
      subtotalPesos: o.subtotalCentavos / 100,
      totalPesos: o.totalCentavos / 100,
      items,
      statusHistory: history,
      payment,
      isPaid,
      isLegacy: !payment,
    };
  });

  const response = NextResponse.json({
    success: true,
    timestamp: new Date().toISOString(),
    restaurantId,
    view,
    summary,
    orders,
  });

  // Prevent caching of live kitchen queue
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");

  return response;
}
