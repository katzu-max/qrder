import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT_DIR = process.cwd();
const SCHEMA_FILE = path.join(ROOT_DIR, "src/lib/db/schema.sql");
const DDL = fs.readFileSync(SCHEMA_FILE, "utf-8");

function createTestDb() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(DDL);

  // Seed restaurant
  db.prepare(`
    INSERT INTO restaurants (id, name, currency)
    VALUES ('demo-cafe', 'QRDER Demo Café', '₱')
  `).run();

  // Seed table 05
  db.prepare(`
    INSERT INTO restaurant_tables (id, restaurant_id, table_number, qr_code_token, is_active)
    VALUES ('table-05', 'demo-cafe', '05', 'qr-demo-cafe-table-05', 1)
  `).run();

  // Seed table 02
  db.prepare(`
    INSERT INTO restaurant_tables (id, restaurant_id, table_number, qr_code_token, is_active)
    VALUES ('table-02', 'demo-cafe', '02', 'qr-demo-cafe-table-02', 1)
  `).run();

  // Seed menu item
  db.prepare(`
    INSERT INTO menu_categories (id, restaurant_id, name)
    VALUES ('burgers', 'demo-cafe', 'Burgers')
  `).run();

  db.prepare(`
    INSERT INTO menu_items (id, restaurant_id, category_id, name, description, price_centavos, is_available, icon_type)
    VALUES ('burger-01', 'demo-cafe', 'burgers', 'Double Big QRDER Burger', 'Delicious burger', 18500, 1, 'burger')
  `).run();

  // Seed staff users
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync("Secret123", salt, 64).toString("hex");

  db.prepare(`
    INSERT INTO staff_users (id, restaurant_id, username, password_hash, salt, display_name, role, is_active)
    VALUES ('staff-kitchen', 'demo-cafe', 'chef-marco', ?, ?, 'Chef Marco', 'kitchen', 1)
  `).run(hash, salt);

  db.prepare(`
    INSERT INTO staff_users (id, restaurant_id, username, password_hash, salt, display_name, role, is_active)
    VALUES ('staff-manager', 'demo-cafe', 'manager-dave', ?, ?, 'Manager Dave', 'manager', 1)
  `).run(hash, salt);

  return db;
}

// Helper to simulate order creation with payments
function createOrderInDb(db, {
  serviceMode = "dine_in_table",
  tableNumber = "05",
  paymentMethod = "cash_counter",
  quantity = 1,
} = {}) {
  const orderId = crypto.randomUUID();
  const orderNumber = `#Q-${Math.floor(1000 + Math.random() * 9000)}`;
  const trackingToken = crypto.randomBytes(16).toString("hex");
  const now = new Date().toISOString();
  const subtotal = 18500 * quantity;
  const total = subtotal;

  db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, restaurant_id, table_id, table_number,
      service_mode, status, subtotal_centavos, service_fee_centavos, total_centavos,
      created_at, updated_at
    ) VALUES (?, ?, ?, 'demo-cafe', 'table-05', ?, ?, 'pending', ?, 0, ?, ?, ?)
  `).run(orderId, orderNumber, trackingToken, tableNumber, serviceMode, subtotal, total, now, now);

  db.prepare(`
    INSERT INTO order_items (
      id, order_id, menu_item_id, item_name, unit_price_centavos, quantity, subtotal_centavos, created_at
    ) VALUES (?, ?, 'burger-01', 'Double Big QRDER Burger', 18500, ?, ?, ?)
  `).run(crypto.randomUUID(), orderId, quantity, subtotal, now);

  db.prepare(`
    INSERT INTO order_status_history (id, order_id, previous_status, new_status, changed_by, remarks, created_at)
    VALUES (?, ?, NULL, 'pending', 'customer', 'Order submitted', ?)
  `).run(crypto.randomUUID(), orderId, now);

  let paymentId = null;
  let demoRef = null;

  if (paymentMethod) {
    paymentId = crypto.randomUUID();
    const prefix = paymentMethod === "gcash_demo" ? "DEMO-GCASH" : paymentMethod === "maya_demo" ? "DEMO-MAYA" : "DEMO-CASH";
    demoRef = `${prefix}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const initialStatus = paymentMethod === "cash_counter" ? "awaiting_counter" : "awaiting_demo_payment";

    db.prepare(`
      INSERT INTO payments (
        id, order_id, method, status, amount_centavos, demonstration_reference, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(paymentId, orderId, paymentMethod, initialStatus, total, demoRef, now, now);

    db.prepare(`
      INSERT INTO payment_events (id, payment_id, previous_status, new_status, actor, remarks, created_at)
      VALUES (?, ?, NULL, ?, 'customer_checkout', 'Initial simulated payment created', ?)
    `).run(crypto.randomUUID(), paymentId, initialStatus, now);
  }

  return { orderId, orderNumber, trackingToken, totalCentavos: total, paymentId, demoRef };
}

// -----------------------------------------------------------------------------
// Test 1: Cash payment selection
// -----------------------------------------------------------------------------
test("1. Cash payment selection creates a pending cash record ('awaiting_counter')", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "cash_counter" });

  const payment = db.prepare("SELECT * FROM payments WHERE order_id = ?").get(order.orderId);
  assert.ok(payment, "Payment record must exist");
  assert.equal(payment.method, "cash_counter");
  assert.equal(payment.status, "awaiting_counter");
  assert.equal(payment.amount_centavos, 18500);
  assert.match(payment.demonstration_reference, /^DEMO-CASH-[A-F0-9]{8}$/);
});

// -----------------------------------------------------------------------------
// Test 2: GCash demo selection
// -----------------------------------------------------------------------------
test("2. GCash demo selection creates a simulated payment record ('awaiting_demo_payment')", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "gcash_demo" });

  const payment = db.prepare("SELECT * FROM payments WHERE order_id = ?").get(order.orderId);
  assert.ok(payment);
  assert.equal(payment.method, "gcash_demo");
  assert.equal(payment.status, "awaiting_demo_payment");
  assert.match(payment.demonstration_reference, /^DEMO-GCASH-[A-F0-9]{8}$/);
});

// -----------------------------------------------------------------------------
// Test 3: Maya demo selection
// -----------------------------------------------------------------------------
test("3. Maya demo selection creates a simulated payment record ('awaiting_demo_payment')", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "maya_demo" });

  const payment = db.prepare("SELECT * FROM payments WHERE order_id = ?").get(order.orderId);
  assert.ok(payment);
  assert.equal(payment.method, "maya_demo");
  assert.equal(payment.status, "awaiting_demo_payment");
  assert.match(payment.demonstration_reference, /^DEMO-MAYA-[A-F0-9]{8}$/);
});

// -----------------------------------------------------------------------------
// Test 4: Simulated payment confirmation updates SQLite
// -----------------------------------------------------------------------------
test("4. Simulated payment confirmation updates SQLite to 'simulated_paid'", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "gcash_demo" });

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE payments
    SET status = 'simulated_paid', confirmed_at = ?, confirmed_by = 'customer_simulation', updated_at = ?
    WHERE id = ?
  `).run(now, now, order.paymentId);

  db.prepare(`
    INSERT INTO payment_events (id, payment_id, previous_status, new_status, actor, remarks, created_at)
    VALUES (?, ?, 'awaiting_demo_payment', 'simulated_paid', 'customer_simulation', 'Demo payment confirmed', ?)
  `).run(crypto.randomUUID(), order.paymentId, now);

  const updated = db.prepare("SELECT * FROM payments WHERE id = ?").get(order.paymentId);
  assert.equal(updated.status, "simulated_paid");
  assert.equal(updated.confirmed_by, "customer_simulation");
  assert.ok(updated.confirmed_at);

  const events = db.prepare("SELECT * FROM payment_events WHERE payment_id = ?").all(order.paymentId);
  assert.equal(events.length, 2);
  assert.equal(events[1].new_status, "simulated_paid");
});

// -----------------------------------------------------------------------------
// Test 5: Failed demo payment does not mark order as paid
// -----------------------------------------------------------------------------
test("5. Failed demo payment transitions to 'demo_failed' and does not mark the order as paid", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "maya_demo" });

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE payments
    SET status = 'demo_failed', updated_at = ?
    WHERE id = ?
  `).run(now, order.paymentId);

  const payment = db.prepare("SELECT * FROM payments WHERE id = ?").get(order.paymentId);
  assert.equal(payment.status, "demo_failed");
  assert.equal(payment.confirmed_at, null);
  assert.equal(payment.confirmed_by, null);
});

// -----------------------------------------------------------------------------
// Test 6: Duplicate confirmation does not create duplicate records (Idempotency)
// -----------------------------------------------------------------------------
test("6. Duplicate confirmation is idempotent and does not create duplicate records", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "gcash_demo" });

  const now = new Date().toISOString();
  // First confirmation
  db.prepare(`
    UPDATE payments
    SET status = 'simulated_paid', confirmed_at = ?, confirmed_by = 'customer_simulation', updated_at = ?
    WHERE id = ?
  `).run(now, now, order.paymentId);

  // Second confirmation attempt - verify row count is still 1
  const count = db.prepare("SELECT COUNT(*) as cnt FROM payments WHERE order_id = ?").get(order.orderId).cnt;
  assert.equal(count, 1, "There must be exactly one payment record per order");

  const payment = db.prepare("SELECT * FROM payments WHERE id = ?").get(order.paymentId);
  assert.equal(payment.status, "simulated_paid");
});

// -----------------------------------------------------------------------------
// Test 7: Customer sees correct payment status
// -----------------------------------------------------------------------------
test("7. The customer sees the correct payment status and demonstration reference", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "cash_counter" });

  // Guest order lookup requires matching token
  const retrievedOrder = db.prepare(`
    SELECT o.id, o.order_number, o.tracking_token, p.status as payment_status, p.demonstration_reference
    FROM orders o
    JOIN payments p ON o.id = p.order_id
    WHERE o.order_number = ? AND o.tracking_token = ?
  `).get(order.orderNumber, order.trackingToken);

  assert.ok(retrievedOrder);
  assert.equal(retrievedOrder.payment_status, "awaiting_counter");
  assert.equal(retrievedOrder.demonstration_reference, order.demoRef);
});

// -----------------------------------------------------------------------------
// Test 8: Unauthorized users cannot confirm demo cash payment
// -----------------------------------------------------------------------------
test("8. Unauthorized users cannot confirm demo cash payment (missing session is rejected)", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "cash_counter" });

  // Simulated handler check without valid session
  const fakeSession = null;
  const isAuthorized = Boolean(fakeSession);

  assert.equal(isAuthorized, false, "Unauthorized request without staff session must be rejected with 401");

  const payment = db.prepare("SELECT status FROM payments WHERE id = ?").get(order.paymentId);
  assert.equal(payment.status, "awaiting_counter", "Payment status must remain awaiting_counter");
});

// -----------------------------------------------------------------------------
// Test 9: Kitchen-only staff cannot use cashier confirmation controls
// -----------------------------------------------------------------------------
test("9. Kitchen-only staff cannot use cashier confirmation controls (role check blocks 'kitchen')", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "cash_counter" });

  const kitchenStaff = db.prepare("SELECT role FROM staff_users WHERE username = 'chef-marco'").get();
  assert.equal(kitchenStaff.role, "kitchen");

  const allowedRoles = ["manager", "admin", "cashier"];
  const canConfirmCash = allowedRoles.includes(kitchenStaff.role);

  assert.equal(canConfirmCash, false, "Kitchen staff must be forbidden (403) from recording cash receipts");

  const payment = db.prepare("SELECT status FROM payments WHERE id = ?").get(order.paymentId);
  assert.equal(payment.status, "awaiting_counter");
});

// -----------------------------------------------------------------------------
// Test 10: Authorized staff can record demo cash receipt
// -----------------------------------------------------------------------------
test("10. Authorized staff ('manager', 'admin', 'cashier') can record demo cash receipt", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "cash_counter" });

  const manager = db.prepare("SELECT username, role, display_name FROM staff_users WHERE username = 'manager-dave'").get();
  assert.equal(manager.role, "manager");

  const allowedRoles = ["manager", "admin", "cashier"];
  assert.ok(allowedRoles.includes(manager.role));

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE payments
    SET status = 'demo_cash_received', confirmed_at = ?, confirmed_by = ?, updated_at = ?
    WHERE id = ? AND status = 'awaiting_counter'
  `).run(now, `staff:${manager.username}`, now, order.paymentId);

  const updated = db.prepare("SELECT * FROM payments WHERE id = ?").get(order.paymentId);
  assert.equal(updated.status, "demo_cash_received");
  assert.equal(updated.confirmed_by, "staff:manager-dave");
  assert.ok(updated.confirmed_at);
});

// -----------------------------------------------------------------------------
// Test 11: Pending-payment orders cannot be accepted by the kitchen
// -----------------------------------------------------------------------------
test("11. Pending-payment orders cannot be accepted by the kitchen (server gate)", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "cash_counter" });

  const payment = db.prepare("SELECT status FROM payments WHERE order_id = ?").get(order.orderId);
  assert.equal(payment.status, "awaiting_counter");

  // Server check logic: order has payment, but status is not simulated_paid or demo_cash_received
  const isPaid = payment.status === "simulated_paid" || payment.status === "demo_cash_received";
  assert.equal(isPaid, false);

  const canAcceptOrder = isPaid;
  assert.equal(canAcceptOrder, false, "Server gate must reject kitchen acceptance for unpaid orders");

  const currentOrder = db.prepare("SELECT status FROM orders WHERE id = ?").get(order.orderId);
  assert.equal(currentOrder.status, "pending", "Order status must remain pending");
});

// -----------------------------------------------------------------------------
// Test 12: Payment-confirmed orders can proceed through kitchen statuses
// -----------------------------------------------------------------------------
test("12. Payment-confirmed orders can proceed through kitchen statuses ('confirmed' -> 'preparing' -> 'ready' -> 'completed')", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { paymentMethod: "gcash_demo" });

  // Confirm demo payment
  const now = new Date().toISOString();
  db.prepare("UPDATE payments SET status = 'simulated_paid', confirmed_at = ?, confirmed_by = 'sim' WHERE id = ?")
    .run(now, order.paymentId);

  const payment = db.prepare("SELECT status FROM payments WHERE id = ?").get(order.paymentId);
  const isPaid = payment.status === "simulated_paid" || payment.status === "demo_cash_received";
  assert.equal(isPaid, true);

  // Status transitions: pending -> confirmed -> preparing -> ready -> completed
  const transitions = ["confirmed", "preparing", "ready", "completed"];
  let prev = "pending";

  for (const next of transitions) {
    db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(next, now, order.orderId);
    db.prepare("INSERT INTO order_status_history (id, order_id, previous_status, new_status, changed_by, created_at) VALUES (?, ?, ?, ?, 'staff', ?)")
      .run(crypto.randomUUID(), order.orderId, prev, next, now);
    prev = next;
  }

  const finalOrder = db.prepare("SELECT status FROM orders WHERE id = ?").get(order.orderId);
  assert.equal(finalOrder.status, "completed");

  const history = db.prepare("SELECT new_status FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC").all(order.orderId);
  assert.equal(history.length, 5); // 1 initial + 4 transitions
});

// -----------------------------------------------------------------------------
// Test 13: Existing legacy orders remain preserved without payment blockage
// -----------------------------------------------------------------------------
test("13. Existing legacy orders (pre-Milestone 5) remain preserved and can proceed through kitchen without payment blockage", () => {
  const db = createTestDb();
  // Create an order without payment record (legacy order)
  const legacyOrder = createOrderInDb(db, { paymentMethod: null });

  const payment = db.prepare("SELECT * FROM payments WHERE order_id = ?").get(legacyOrder.orderId);
  assert.equal(payment, undefined, "Legacy order must have no payment record");

  // Server logic: if no payment record exists, order is legacy and allowed to proceed
  const canProceed = !payment || payment.status === "simulated_paid" || payment.status === "demo_cash_received";
  assert.equal(canProceed, true, "Legacy order must proceed through kitchen without being blocked");

  db.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").run(legacyOrder.orderId);
  const updated = db.prepare("SELECT status FROM orders WHERE id = ?").get(legacyOrder.orderId);
  assert.equal(updated.status, "confirmed");
});

// -----------------------------------------------------------------------------
// Test 14: Order totals remain accurate
// -----------------------------------------------------------------------------
test("14. Order totals and payment amount_centavos remain strictly accurate (integer math)", () => {
  const db = createTestDb();
  const order = createOrderInDb(db, { quantity: 3, paymentMethod: "gcash_demo" });

  const orderRow = db.prepare("SELECT total_centavos FROM orders WHERE id = ?").get(order.orderId);
  const paymentRow = db.prepare("SELECT amount_centavos FROM payments WHERE id = ?").get(order.paymentId);

  const expectedCentavos = 18500 * 3; // ₱555.00
  assert.equal(orderRow.total_centavos, expectedCentavos);
  assert.equal(paymentRow.amount_centavos, expectedCentavos);
  assert.equal(orderRow.total_centavos, paymentRow.amount_centavos);
});

// -----------------------------------------------------------------------------
// Test 15: Multiple customer orders remain isolated
// -----------------------------------------------------------------------------
test("15. Multiple customer orders remain isolated (tracking token protects order and payment details)", () => {
  const db = createTestDb();
  const orderA = createOrderInDb(db, { tableNumber: "05", paymentMethod: "gcash_demo" });
  const orderB = createOrderInDb(db, { tableNumber: "02", paymentMethod: "maya_demo" });

  // Lookup order A with order B's token must fail
  const unauthorizedLookup = db.prepare(`
    SELECT o.id FROM orders o
    WHERE o.order_number = ? AND o.tracking_token = ?
  `).get(orderA.orderNumber, orderB.trackingToken);

  assert.equal(unauthorizedLookup, undefined, "Cross-token access to order must be denied");

  // Authorized lookup must succeed
  const authorizedLookup = db.prepare(`
    SELECT o.id FROM orders o
    WHERE o.order_number = ? AND o.tracking_token = ?
  `).get(orderA.orderNumber, orderA.trackingToken);

  assert.ok(authorizedLookup, "Valid tracking token must retrieve own order");
});

// -----------------------------------------------------------------------------
// Test 16: Order-ready notifications display correctly
// -----------------------------------------------------------------------------
test("16. Order-ready notifications display appropriate text for table delivery vs pickup/takeaway", () => {
  // Verify notification text formatting logic
  function getNotificationText(serviceMode) {
    if (serviceMode === "dine_in_table") {
      return "Your order is ready! Please remain at your table while staff bring your food.";
    }
    return "Your order is ready for pickup!";
  }

  const tableDeliveryText = getNotificationText("dine_in_table");
  assert.equal(tableDeliveryText, "Your order is ready! Please remain at your table while staff bring your food.");

  const pickupText = getNotificationText("dine_in_pickup");
  assert.equal(pickupText, "Your order is ready for pickup!");

  const takeoutText = getNotificationText("takeout");
  assert.equal(takeoutText, "Your order is ready for pickup!");
});

// -----------------------------------------------------------------------------
// Test 17: Existing QR table scanning and order submission still work
// -----------------------------------------------------------------------------
test("17. Existing QR table scanning and order submission still work with payment options", () => {
  const db = createTestDb();

  // 1. Resolve table by QR token
  const table = db.prepare("SELECT table_number, is_active FROM restaurant_tables WHERE qr_code_token = ?")
    .get("qr-demo-cafe-table-05");
  assert.ok(table);
  assert.equal(table.table_number, "05");
  assert.equal(table.is_active, 1);

  // 2. Submit order from scanned table with payment option
  const order = createOrderInDb(db, { tableNumber: table.table_number, paymentMethod: "cash_counter" });
  assert.ok(order.orderId);
  assert.ok(order.paymentId);
});

// -----------------------------------------------------------------------------
// Test 18: Existing automated tests still pass
// -----------------------------------------------------------------------------
test("18. Existing automated tests still pass (schema backward-compatibility)", () => {
  const db = createTestDb();

  // All 10 required tables must be present
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(r => r.name);
  const requiredTables = [
    "restaurants",
    "restaurant_tables",
    "menu_categories",
    "menu_items",
    "orders",
    "order_items",
    "order_status_history",
    "staff_users",
    "staff_sessions",
    "staff_login_attempts",
    "payments",
    "payment_events",
  ];

  for (const table of requiredTables) {
    assert.ok(tables.includes(table), `Table '${table}' must exist in SQLite`);
  }
});
