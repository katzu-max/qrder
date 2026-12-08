import crypto from "crypto";
import { getDb } from "./index";

export type PaymentMethod = "cash_counter" | "gcash_demo" | "maya_demo";

export type PaymentStatus =
  | "awaiting_counter"
  | "awaiting_demo_payment"
  | "simulated_paid"
  | "demo_cash_received"
  | "demo_failed"
  | "demo_cancelled";

export interface PaymentEventRecord {
  id: string;
  paymentId: string;
  previousStatus: string | null;
  newStatus: string;
  actor: string;
  remarks: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber?: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountCentavos: number;
  amountPesos: number;
  demonstrationReference: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  confirmedBy: string | null;
  events?: PaymentEventRecord[];
}

export interface PendingCashOrder {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  restaurantId: string;
  tableNumber: string | null;
  serviceMode: string;
  amountCentavos: number;
  amountPesos: number;
  demonstrationReference: string;
  createdAt: string;
  customerNotes: string | null;
}

/**
 * Generate a unique demonstration reference code, clearly marked as DEMO.
 */
export function generateDemoReference(method: PaymentMethod): string {
  const randomSuffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  switch (method) {
    case "gcash_demo":
      return `DEMO-GCASH-${randomSuffix}`;
    case "maya_demo":
      return `DEMO-MAYA-${randomSuffix}`;
    case "cash_counter":
    default:
      return `DEMO-CASH-${randomSuffix}`;
  }
}

/**
 * Create a new simulated payment record for an order within an ACID transaction.
 */
export function createPaymentRecord(
  params: {
    orderId: string;
    method: PaymentMethod;
    amountCentavos: number;
    actor?: string;
  },
  customDb?: ReturnType<typeof getDb>
): PaymentRecord {
  const db = customDb || getDb();

  // Validate amount
  if (typeof params.amountCentavos !== "number" || params.amountCentavos < 0) {
    throw new Error("Invalid amountCentavos: must be a non-negative integer");
  }

  // Determine initial status based on method
  let initialStatus: PaymentStatus = "awaiting_counter";
  if (params.method === "gcash_demo" || params.method === "maya_demo") {
    initialStatus = "awaiting_demo_payment";
  }

  const paymentId = crypto.randomUUID();
  const demoRef = generateDemoReference(params.method);
  const now = new Date().toISOString().replace("T", " ").substring(0, 19);
  const actor = params.actor || "customer_checkout";

  const insertPayment = db.prepare(`
    INSERT INTO payments (
      id, order_id, method, status, amount_centavos,
      demonstration_reference, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertEvent = db.prepare(`
    INSERT INTO payment_events (
      id, payment_id, previous_status, new_status, actor, remarks, created_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    insertPayment.run(
      paymentId,
      params.orderId,
      params.method,
      initialStatus,
      params.amountCentavos,
      demoRef,
      now,
      now
    );

    insertEvent.run(
      crypto.randomUUID(),
      paymentId,
      initialStatus,
      actor,
      `Simulated payment created via ${params.method}`,
      now
    );
  });

  tx();

  return {
    id: paymentId,
    orderId: params.orderId,
    method: params.method,
    status: initialStatus,
    amountCentavos: params.amountCentavos,
    amountPesos: params.amountCentavos / 100,
    demonstrationReference: demoRef,
    createdAt: now,
    updatedAt: now,
    confirmedAt: null,
    confirmedBy: null,
    events: [
      {
        id: crypto.randomUUID(),
        paymentId,
        previousStatus: null,
        newStatus: initialStatus,
        actor,
        remarks: `Simulated payment created via ${params.method}`,
        createdAt: now,
      },
    ],
  };
}

/**
 * Retrieve the payment record associated with a specific order ID.
 */
export function getPaymentByOrderId(
  orderId: string,
  customDb?: ReturnType<typeof getDb>
): PaymentRecord | null {
  const db = customDb || getDb();

  const row = db.prepare(`
    SELECT
      id, order_id, method, status, amount_centavos,
      demonstration_reference, created_at, updated_at,
      confirmed_at, confirmed_by
    FROM payments
    WHERE order_id = ?
    ORDER BY created_at DESC
    LIMIT 1
  `).get(orderId) as {
    id: string;
    order_id: string;
    method: PaymentMethod;
    status: PaymentStatus;
    amount_centavos: number;
    demonstration_reference: string;
    created_at: string;
    updated_at: string;
    confirmed_at: string | null;
    confirmed_by: string | null;
  } | undefined;

  if (!row) return null;

  const eventRows = db.prepare(`
    SELECT id, payment_id, previous_status, new_status, actor, remarks, created_at
    FROM payment_events
    WHERE payment_id = ?
    ORDER BY created_at ASC
  `).all(row.id) as Array<{
    id: string;
    payment_id: string;
    previous_status: string | null;
    new_status: string;
    actor: string;
    remarks: string | null;
    created_at: string;
  }>;

  return {
    id: row.id,
    orderId: row.order_id,
    method: row.method,
    status: row.status,
    amountCentavos: row.amount_centavos,
    amountPesos: row.amount_centavos / 100,
    demonstrationReference: row.demonstration_reference,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    confirmedAt: row.confirmed_at,
    confirmedBy: row.confirmed_by,
    events: eventRows.map((e) => ({
      id: e.id,
      paymentId: e.payment_id,
      previousStatus: e.previous_status,
      newStatus: e.new_status,
      actor: e.actor,
      remarks: e.remarks,
      createdAt: e.created_at,
    })),
  };
}

/**
 * Retrieve the payment record for an order given the human-readable order number.
 */
export function getPaymentByOrderNumber(
  orderNumber: string,
  customDb?: ReturnType<typeof getDb>
): PaymentRecord | null {
  const db = customDb || getDb();

  const orderRow = db.prepare("SELECT id FROM orders WHERE order_number = ?").get(orderNumber) as
    | { id: string }
    | undefined;

  if (!orderRow) return null;
  const payment = getPaymentByOrderId(orderRow.id, db);
  if (payment) {
    payment.orderNumber = orderNumber;
  }
  return payment;
}

/**
 * Valid status transitions for the payment demonstration.
 */
const VALID_PAYMENT_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  awaiting_counter: ["demo_cash_received", "demo_cancelled"],
  awaiting_demo_payment: ["simulated_paid", "demo_failed", "demo_cancelled"],
  demo_failed: ["simulated_paid", "demo_cancelled"], // allows customer retry
  simulated_paid: [],
  demo_cash_received: [],
  demo_cancelled: [],
};

/**
 * Atomically update payment status with transition validation, optimistic locking, and audit logging.
 */
export function updatePaymentStatus(
  params: {
    paymentId: string;
    nextStatus: PaymentStatus;
    actor: string;
    remarks?: string;
  },
  customDb?: ReturnType<typeof getDb>
): PaymentRecord {
  const db = customDb || getDb();

  const current = db.prepare(`
    SELECT
      id, order_id, method, status, amount_centavos,
      demonstration_reference, created_at, updated_at,
      confirmed_at, confirmed_by
    FROM payments
    WHERE id = ?
  `).get(params.paymentId) as {
    id: string;
    order_id: string;
    method: PaymentMethod;
    status: PaymentStatus;
    amount_centavos: number;
    demonstration_reference: string;
    created_at: string;
    updated_at: string;
    confirmed_at: string | null;
    confirmed_by: string | null;
  } | undefined;

  if (!current) {
    throw new Error(`Payment record '${params.paymentId}' not found`);
  }

  // Idempotency: if already at the requested status, return gracefully
  if (current.status === params.nextStatus) {
    return getPaymentByOrderId(current.order_id, db)!;
  }

  // Validate state transition
  const allowed = VALID_PAYMENT_TRANSITIONS[current.status] || [];
  if (!allowed.includes(params.nextStatus)) {
    throw new Error(
      `Invalid payment status transition from '${current.status}' to '${params.nextStatus}'. Allowed: [${allowed.join(", ")}]`
    );
  }

  const now = new Date().toISOString().replace("T", " ").substring(0, 19);
  const isConfirmed = params.nextStatus === "simulated_paid" || params.nextStatus === "demo_cash_received";

  const tx = db.transaction(() => {
    const updateResult = db.prepare(`
      UPDATE payments
      SET
        status = ?,
        updated_at = ?,
        confirmed_at = CASE WHEN ? = 1 THEN ? ELSE confirmed_at END,
        confirmed_by = CASE WHEN ? = 1 THEN ? ELSE confirmed_by END
      WHERE id = ? AND status = ?
    `).run(
      params.nextStatus,
      now,
      isConfirmed ? 1 : 0,
      now,
      isConfirmed ? 1 : 0,
      params.actor,
      current.id,
      current.status
    );

    if (updateResult.changes === 0) {
      throw new Error("CONFLICT: Payment was concurrently modified by another request");
    }

    // Insert audit event
    db.prepare(`
      INSERT INTO payment_events (
        id, payment_id, previous_status, new_status, actor, remarks, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      current.id,
      current.status,
      params.nextStatus,
      params.actor,
      params.remarks || `Status transitioned to ${params.nextStatus}`,
      now
    );
  });

  tx();

  return getPaymentByOrderId(current.order_id, db)!;
}

/**
 * List orders with 'awaiting_counter' status for staff payment receipt recording.
 */
export function listPendingCashOrders(
  restaurantId: string,
  customDb?: ReturnType<typeof getDb>
): PendingCashOrder[] {
  const db = customDb || getDb();

  const rows = db.prepare(`
    SELECT
      p.id as payment_id,
      p.order_id,
      p.amount_centavos,
      p.demonstration_reference,
      p.created_at,
      o.order_number,
      o.restaurant_id,
      o.table_number,
      o.service_mode,
      o.customer_notes
    FROM payments p
    JOIN orders o ON p.order_id = o.id
    WHERE o.restaurant_id = ? AND p.status = 'awaiting_counter' AND o.status != 'cancelled'
    ORDER BY p.created_at ASC
  `).all(restaurantId) as Array<{
    payment_id: string;
    order_id: string;
    amount_centavos: number;
    demonstration_reference: string;
    created_at: string;
    order_number: string;
    restaurant_id: string;
    table_number: string | null;
    service_mode: string;
    customer_notes: string | null;
  }>;

  return rows.map((r) => ({
    paymentId: r.payment_id,
    orderId: r.order_id,
    orderNumber: r.order_number,
    restaurantId: r.restaurant_id,
    tableNumber: r.table_number,
    serviceMode: r.service_mode,
    amountCentavos: r.amount_centavos,
    amountPesos: r.amount_centavos / 100,
    demonstrationReference: r.demonstration_reference,
    createdAt: r.created_at,
    customerNotes: r.customer_notes,
  }));
}
