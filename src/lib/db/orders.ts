import crypto from "crypto";
import { getDb } from "./index";
import { OrderMode } from "@/types/restaurant";
import {
  PaymentMethod,
  PaymentRecord,
  createPaymentRecord,
  getPaymentByOrderId,
} from "./payments";

export interface CreateOrderItemInput {
  menuItemId: string;
  quantity: number;
  notes?: string;
}

export interface CreateOrderInput {
  restaurantId: string;
  tableNumber?: string;
  serviceMode: OrderMode;
  items: CreateOrderItemInput[];
  customerNotes?: string;
  idempotencyKey?: string;
  qrToken?: string;
  paymentMethod?: PaymentMethod;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  trackingToken: string;
  restaurantId: string;
  tableNumber: string | null;
  serviceMode: OrderMode;
  status: "pending" | "confirmed" | "preparing" | "ready" | "completed" | "cancelled";
  subtotalCentavos: number;
  serviceFeeCentavos: number;
  totalCentavos: number;
  subtotalPesos: number;
  totalPesos: number;
  customerNotes: string | null;
  createdAt: string;
  updatedAt: string;
  items?: OrderItemRecord[];
  statusHistory?: OrderStatusHistoryRecord[];
  payment?: PaymentRecord | null;
}

export interface OrderItemRecord {
  id: string;
  menuItemId: string;
  itemName: string;
  unitPriceCentavos: number;
  unitPricePesos: number;
  quantity: number;
  subtotalCentavos: number;
  subtotalPesos: number;
  notes: string | null;
}

export interface OrderStatusHistoryRecord {
  id: string;
  previousStatus: string | null;
  newStatus: string;
  changedBy: string;
  remarks: string | null;
  createdAt: string;
}

/**
 * Generate human-readable order number, e.g. #Q-0101
 */
function generateOrderNumber(db: ReturnType<typeof getDb>): string {
  const row = db.prepare("SELECT count(*) as count FROM orders").get() as { count: number };
  const nextNum = (row.count + 1).toString().padStart(4, "0");
  return `#Q-${nextNum}`;
}

/**
 * Authoritatively validate and create a real customer order in SQLite.
 * Executes in a single ACID transaction with full rollback on failure.
 */
export function createOrder(input: CreateOrderInput, customDb?: ReturnType<typeof getDb>): OrderRecord {
  const db = customDb || getDb();

  // 1. Idempotency Check: if key provided and already processed, return existing order
  if (input.idempotencyKey) {
    const existing = db.prepare(`
      SELECT id, order_number, tracking_token
      FROM orders
      WHERE idempotency_key = ?
    `).get(input.idempotencyKey) as { id: string; order_number: string; tracking_token: string } | undefined;

    if (existing) {
      const order = getOrderDetails(existing.order_number, existing.tracking_token, db);
      if (order) return order;
    }
  }

  // 2. Validate Restaurant
  if (!input.restaurantId || typeof input.restaurantId !== "string") {
    throw new Error("Invalid or missing restaurantId");
  }

  const restaurant = db.prepare("SELECT id FROM restaurants WHERE id = ?").get(input.restaurantId);
  if (!restaurant) {
    throw new Error(`Restaurant '${input.restaurantId}' not found`);
  }

  // 3. Validate Service Mode & Table
  const validModes: OrderMode[] = ["dine_in_table", "dine_in_pickup", "takeout"];
  if (!validModes.includes(input.serviceMode)) {
    throw new Error(`Invalid serviceMode '${input.serviceMode}'`);
  }

  let formattedTableNum: string | null = null;
  let tableId: string | null = null;

  if (input.serviceMode !== "takeout") {
    if (!input.tableNumber || typeof input.tableNumber !== "string" || input.tableNumber.trim() === "") {
      throw new Error("Table number is required for dine-in orders");
    }

    const cleanNum = input.tableNumber.replace("table-", "").trim().padStart(2, "0");
    const tableRow = db.prepare(`
      SELECT id, table_number, is_active, qr_code_token
      FROM restaurant_tables
      WHERE restaurant_id = ? AND (table_number = ? OR id = ?)
    `).get(input.restaurantId, cleanNum, `table-${cleanNum}`) as {
      id: string;
      table_number: string;
      is_active: number;
      qr_code_token: string;
    } | undefined;

    if (!tableRow || tableRow.is_active !== 1) {
      throw new Error(`Table '${input.tableNumber}' is not valid or active for this restaurant`);
    }

    // If a qrToken was supplied with the dine-in order, verify that it matches this table
    if (input.qrToken && input.qrToken !== tableRow.qr_code_token) {
      throw new Error(`Supplied QR code token does not match Table ${tableRow.table_number}`);
    }

    formattedTableNum = tableRow.table_number;
    tableId = tableRow.id;
  }

  // 4. Validate Items Array
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("Order must contain at least one item");
  }

  if (input.items.length > 50) {
    throw new Error("Order exceeds maximum allowed item count");
  }

  // 5. Query Authoritative Menu Item Details & Prices (Centavos)
  const getItemStmt = db.prepare(`
    SELECT id, restaurant_id, name, price_centavos, is_available
    FROM menu_items
    WHERE id = ?
  `);

  interface ValidatedItem {
    id: string;
    menuItemId: string;
    name: string;
    unitPriceCentavos: number;
    quantity: number;
    subtotalCentavos: number;
    notes: string | null;
  }

  const validatedItems: ValidatedItem[] = [];
  let subtotalCentavos = 0;

  for (const itemInput of input.items) {
    if (!itemInput.menuItemId || typeof itemInput.menuItemId !== "string") {
      throw new Error("Invalid menuItemId in order");
    }

    const quantity = Math.floor(Number(itemInput.quantity));
    if (isNaN(quantity) || quantity <= 0 || quantity > 99) {
      throw new Error(`Invalid quantity ${itemInput.quantity} for item ${itemInput.menuItemId}`);
    }

    const menuItem = getItemStmt.get(itemInput.menuItemId) as {
      id: string;
      restaurant_id: string;
      name: string;
      price_centavos: number;
      is_available: number;
    } | undefined;

    if (!menuItem) {
      throw new Error(`Menu item '${itemInput.menuItemId}' does not exist`);
    }

    if (menuItem.restaurant_id !== input.restaurantId) {
      throw new Error(`Menu item '${itemInput.menuItemId}' does not belong to restaurant '${input.restaurantId}'`);
    }

    if (menuItem.is_available !== 1) {
      throw new Error(`Menu item '${menuItem.name}' is currently unavailable/sold out`);
    }

    const itemSubtotal = menuItem.price_centavos * quantity;
    subtotalCentavos += itemSubtotal;

    validatedItems.push({
      id: crypto.randomUUID(),
      menuItemId: menuItem.id,
      name: menuItem.name,
      unitPriceCentavos: menuItem.price_centavos,
      quantity,
      subtotalCentavos: itemSubtotal,
      notes: itemInput.notes?.slice(0, 200) || null,
    });
  }

  const serviceFeeCentavos = 0; // Campus Cafeteria Demo
  const totalCentavos = subtotalCentavos + serviceFeeCentavos;

  // 6. Generate Identifiers
  const orderId = crypto.randomUUID();
  const orderNumber = generateOrderNumber(db);
  const trackingToken = crypto.randomBytes(16).toString("hex"); // 32-character secure random token
  const now = new Date().toISOString().replace("T", " ").substring(0, 19);

  // 7. Execute Single Transaction
  const insertOrder = db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, idempotency_key,
      restaurant_id, table_id, table_number, service_mode,
      status, subtotal_centavos, service_fee_centavos, total_centavos,
      customer_notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)
  `);

  const insertOrderItem = db.prepare(`
    INSERT INTO order_items (
      id, order_id, menu_item_id, item_name,
      unit_price_centavos, quantity, subtotal_centavos, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertStatusHistory = db.prepare(`
    INSERT INTO order_status_history (
      id, order_id, previous_status, new_status, changed_by, remarks, created_at
    ) VALUES (?, ?, NULL, 'pending', 'customer', 'Order submitted by customer', ?)
  `);

  const orderTransaction = db.transaction(() => {
    insertOrder.run(
      orderId,
      orderNumber,
      trackingToken,
      input.idempotencyKey || null,
      input.restaurantId,
      tableId,
      formattedTableNum,
      input.serviceMode,
      subtotalCentavos,
      serviceFeeCentavos,
      totalCentavos,
      input.customerNotes?.slice(0, 300) || null,
      now,
      now
    );

    for (const item of validatedItems) {
      insertOrderItem.run(
        item.id,
        orderId,
        item.menuItemId,
        item.name,
        item.unitPriceCentavos,
        item.quantity,
        item.subtotalCentavos,
        item.notes,
        now
      );
    }

    insertStatusHistory.run(crypto.randomUUID(), orderId, now);

    // If payment method provided, record initial simulated payment
    if (input.paymentMethod) {
      createPaymentRecord(
        {
          orderId,
          method: input.paymentMethod,
          amountCentavos: totalCentavos,
          actor: "customer_checkout",
        },
        db
      );
    }
  });

  orderTransaction();

  const payment = input.paymentMethod ? getPaymentByOrderId(orderId, db) : null;

  // Return the newly created order record
  return {
    id: orderId,
    orderNumber,
    trackingToken,
    restaurantId: input.restaurantId,
    tableNumber: formattedTableNum,
    serviceMode: input.serviceMode,
    status: "pending",
    subtotalCentavos,
    serviceFeeCentavos,
    totalCentavos,
    subtotalPesos: subtotalCentavos / 100,
    totalPesos: totalCentavos / 100,
    customerNotes: input.customerNotes || null,
    createdAt: now,
    updatedAt: now,
    payment,
    items: validatedItems.map((vi) => ({
      id: vi.id,
      menuItemId: vi.menuItemId,
      itemName: vi.name,
      unitPriceCentavos: vi.unitPriceCentavos,
      unitPricePesos: vi.unitPriceCentavos / 100,
      quantity: vi.quantity,
      subtotalCentavos: vi.subtotalCentavos,
      subtotalPesos: vi.subtotalCentavos / 100,
      notes: vi.notes,
    })),
  };
}

/**
 * Retrieve saved order details with guest tracking token authorization.
 */
export function getOrderDetails(
  orderNumber: string,
  trackingToken: string,
  customDb?: ReturnType<typeof getDb>
): OrderRecord | null {
  const db = customDb || getDb();

  const orderRow = db.prepare(`
    SELECT
      id, order_number, tracking_token, restaurant_id, table_number,
      service_mode, status, subtotal_centavos, service_fee_centavos,
      total_centavos, customer_notes, created_at, updated_at
    FROM orders
    WHERE order_number = ?
  `).get(orderNumber) as {
    id: string;
    order_number: string;
    tracking_token: string;
    restaurant_id: string;
    table_number: string | null;
    service_mode: OrderMode;
    status: "pending" | "confirmed" | "preparing" | "ready" | "completed" | "cancelled";
    subtotal_centavos: number;
    service_fee_centavos: number;
    total_centavos: number;
    customer_notes: string | null;
    created_at: string;
    updated_at: string;
  } | undefined;

  if (!orderRow) return null;

  // Protect guest order details: verify token
  if (!trackingToken || orderRow.tracking_token !== trackingToken) {
    throw new Error("UNAUTHORIZED");
  }

  // Fetch items
  const itemRows = db.prepare(`
    SELECT
      id, menu_item_id, item_name, unit_price_centavos, quantity,
      subtotal_centavos, notes
    FROM order_items
    WHERE order_id = ?
    ORDER BY created_at ASC
  `).all(orderRow.id) as Array<{
    id: string;
    menu_item_id: string;
    item_name: string;
    unit_price_centavos: number;
    quantity: number;
    subtotal_centavos: number;
    notes: string | null;
  }>;

  // Fetch status history
  const historyRows = db.prepare(`
    SELECT
      id, previous_status, new_status, changed_by, remarks, created_at
    FROM order_status_history
    WHERE order_id = ?
    ORDER BY created_at ASC
  `).all(orderRow.id) as Array<{
    id: string;
    previous_status: string | null;
    new_status: string;
    changed_by: string;
    remarks: string | null;
    created_at: string;
  }>;

  // Fetch payment details if present
  const payment = getPaymentByOrderId(orderRow.id, db);

  return {
    id: orderRow.id,
    orderNumber: orderRow.order_number,
    trackingToken: orderRow.tracking_token,
    restaurantId: orderRow.restaurant_id,
    tableNumber: orderRow.table_number,
    serviceMode: orderRow.service_mode,
    status: orderRow.status,
    subtotalCentavos: orderRow.subtotal_centavos,
    serviceFeeCentavos: orderRow.service_fee_centavos,
    totalCentavos: orderRow.total_centavos,
    subtotalPesos: orderRow.subtotal_centavos / 100,
    totalPesos: orderRow.total_centavos / 100,
    customerNotes: orderRow.customer_notes,
    createdAt: orderRow.created_at,
    updatedAt: orderRow.updated_at,
    payment,
    items: itemRows.map((ir) => ({
      id: ir.id,
      menuItemId: ir.menu_item_id,
      itemName: ir.item_name,
      unitPriceCentavos: ir.unit_price_centavos,
      unitPricePesos: ir.unit_price_centavos / 100,
      quantity: ir.quantity,
      subtotalCentavos: ir.subtotal_centavos,
      subtotalPesos: ir.subtotal_centavos / 100,
      notes: ir.notes,
    })),
    statusHistory: historyRows.map((hr) => ({
      id: hr.id,
      previousStatus: hr.previous_status,
      newStatus: hr.new_status,
      changedBy: hr.changed_by,
      remarks: hr.remarks,
      createdAt: hr.created_at,
    })),
  };
}
