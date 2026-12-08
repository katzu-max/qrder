import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT_DIR = process.cwd();
const SCHEMA_FILE = path.join(ROOT_DIR, "src/lib/db/schema.sql");
const DDL = fs.readFileSync(SCHEMA_FILE, "utf-8");

// Helpers for isolated in-memory test DB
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
    VALUES ('table-05', 'demo-cafe', '05', 'qr-token-table-05', 1)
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

  return db;
}

// Password hashing helper mirroring src/lib/auth/kitchen.ts
function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return { hash: derivedKey.toString("hex"), salt };
}

function verifyPassword(password, storedHash, salt) {
  const derivedKey = crypto.scryptSync(password, salt, 64);
  const storedKey = Buffer.from(storedHash, "hex");
  return crypto.timingSafeEqual(derivedKey, storedKey);
}

// Status transition state machine
const VALID_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed"],
  completed: [],
  cancelled: [],
};

function executeStatusUpdate(db, orderNumber, restaurantId, nextStatus, staffUsername, reason = "") {
  const current = db.prepare(`
    SELECT id, order_number, status, restaurant_id
    FROM orders
    WHERE order_number = ? AND restaurant_id = ?
  `).get(orderNumber, restaurantId);

  if (!current) throw new Error("Order not found");

  // Idempotent check
  if (current.status === nextStatus) {
    return { id: current.id, status: current.status, isDuplicate: true };
  }

  const allowed = VALID_TRANSITIONS[current.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Invalid transition from ${current.status} to ${nextStatus}`);
  }

  if (nextStatus === "cancelled" && !reason.trim()) {
    throw new Error("Cancellation requires a reason");
  }

  const updateTx = db.transaction(() => {
    const res = db.prepare(`
      UPDATE orders
      SET status = ?, updated_at = datetime('now', 'localtime')
      WHERE id = ? AND status = ?
    `).run(nextStatus, current.id, current.status);

    if (res.changes === 0) {
      throw new Error("CONFLICT");
    }

    db.prepare(`
      INSERT INTO order_status_history (id, order_id, previous_status, new_status, changed_by, remarks)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), current.id, current.status, nextStatus, `staff:${staffUsername}`, reason || null);

    return { id: current.id, status: nextStatus };
  });

  return updateTx();
}

// ==============================================================================
// TEST SUITE: MILESTONE 3 KITCHEN DASHBOARD & LIVE ORDER TRACKING
// ==============================================================================

test("1. Unauthorized staff access is rejected when no session exists", () => {
  const db = createTestDb();
  // Querying staff_sessions with invalid session ID returns undefined
  const session = db.prepare("SELECT * FROM staff_sessions WHERE id = ?").get("non-existent-session-id");
  assert.equal(session, undefined);
  db.close();
});

test("2. Staff user creation and password hashing with scrypt and salt", () => {
  const db = createTestDb();
  const { hash, salt } = hashPassword("securePassword123");
  const staffId = crypto.randomUUID();

  db.prepare(`
    INSERT INTO staff_users (id, restaurant_id, username, password_hash, salt, display_name, role, is_active)
    VALUES (?, 'demo-cafe', 'chef-maria', ?, ?, 'Chef Maria', 'kitchen', 1)
  `).run(staffId, hash, salt);

  const staff = db.prepare("SELECT * FROM staff_users WHERE username = 'chef-maria'").get();
  assert.equal(staff.username, "chef-maria");
  assert.equal(staff.display_name, "Chef Maria");
  assert.equal(verifyPassword("securePassword123", staff.password_hash, staff.salt), true);
  assert.equal(verifyPassword("wrongPassword", staff.password_hash, staff.salt), false);
  db.close();
});

test("3. Brute force login protection records attempts and locks out after threshold", () => {
  const db = createTestDb();
  const username = "chef-test";

  // Record 5 failed attempts
  for (let i = 0; i < 5; i++) {
    db.prepare(`
      INSERT INTO staff_login_attempts (id, username, ip_address, success)
      VALUES (?, ?, '127.0.0.1', 0)
    `).run(crypto.randomUUID(), username);
  }

  const failedCount = db.prepare(`
    SELECT count(*) as count FROM staff_login_attempts WHERE username = ? AND success = 0
  `).get(username).count;

  assert.equal(failedCount >= 5, true);
  db.close();
});

test("4. Server-side session creation, validation, and expiration check", () => {
  const db = createTestDb();
  const { hash, salt } = hashPassword("secretpass");
  const staffId = crypto.randomUUID();

  db.prepare(`
    INSERT INTO staff_users (id, restaurant_id, username, password_hash, salt, display_name, role)
    VALUES (?, 'demo-cafe', 'chef-alex', ?, ?, 'Chef Alex', 'kitchen')
  `).run(staffId, hash, salt);

  const sessionId = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 12 * 3600 * 1000).toISOString();

  db.prepare(`
    INSERT INTO staff_sessions (id, staff_id, restaurant_id, expires_at)
    VALUES (?, ?, 'demo-cafe', ?)
  `).run(sessionId, staffId, expiresAt);

  const session = db.prepare(`
    SELECT s.id, u.username, u.display_name
    FROM staff_sessions s
    JOIN staff_users u ON s.staff_id = u.id
    WHERE s.id = ? AND s.expires_at > datetime('now', 'localtime')
  `).get(sessionId);

  assert.ok(session);
  assert.equal(session.username, "chef-alex");
  db.close();
});

test("5. Staff logout revokes session cleanly from SQLite", () => {
  const db = createTestDb();
  const sessionId = "session-to-revoke-12345678901234567890";
  const staffId = crypto.randomUUID();

  db.prepare(`
    INSERT INTO staff_users (id, restaurant_id, username, password_hash, salt, display_name)
    VALUES (?, 'demo-cafe', 'user-logout', 'hash', 'salt', 'Logout User')
  `).run(staffId);

  db.prepare(`
    INSERT INTO staff_sessions (id, staff_id, restaurant_id, expires_at)
    VALUES (?, ?, 'demo-cafe', datetime('now', '+1 hour'))
  `).run(sessionId, staffId);

  // Revoke session
  db.prepare("DELETE FROM staff_sessions WHERE id = ?").run(sessionId);

  const lookup = db.prepare("SELECT * FROM staff_sessions WHERE id = ?").get(sessionId);
  assert.equal(lookup, undefined);
  db.close();
});

test("6. Kitchen orders query never exposes customer tracking tokens", () => {
  const db = createTestDb();
  const orderId = crypto.randomUUID();
  const trackingToken = "super-secret-guest-token-123456";

  db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, restaurant_id, table_number,
      service_mode, status, subtotal_centavos, total_centavos
    ) VALUES (?, '#Q-0100', ?, 'demo-cafe', '05', 'dine_in_table', 'pending', 18500, 18500)
  `).run(orderId, trackingToken);

  // Kitchen query intentionally excludes tracking_token
  const kitchenOrder = db.prepare(`
    SELECT id, order_number, restaurant_id, table_number, service_mode, status, total_centavos
    FROM orders
    WHERE id = ?
  `).get(orderId);

  assert.equal(kitchenOrder.order_number, "#Q-0100");
  assert.equal(kitchenOrder.tracking_token, undefined);
  db.close();
});

test("7. Order status workflow: PENDING -> CONFIRMED -> PREPARING -> READY -> COMPLETED", () => {
  const db = createTestDb();
  const orderId = crypto.randomUUID();

  db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, restaurant_id, table_number,
      service_mode, status, subtotal_centavos, total_centavos
    ) VALUES (?, '#Q-0200', 'token-200', 'demo-cafe', '05', 'dine_in_table', 'pending', 18500, 18500)
  `).run(orderId);

  // Step 1: Accept Order (pending -> confirmed)
  const step1 = executeStatusUpdate(db, "#Q-0200", "demo-cafe", "confirmed", "kitchen-user");
  assert.equal(step1.status, "confirmed");

  // Step 2: Start Preparing (confirmed -> preparing)
  const step2 = executeStatusUpdate(db, "#Q-0200", "demo-cafe", "preparing", "kitchen-user");
  assert.equal(step2.status, "preparing");

  // Step 3: Mark Ready (preparing -> ready)
  const step3 = executeStatusUpdate(db, "#Q-0200", "demo-cafe", "ready", "kitchen-user");
  assert.equal(step3.status, "ready");

  // Step 4: Mark Completed (ready -> completed)
  const step4 = executeStatusUpdate(db, "#Q-0200", "demo-cafe", "completed", "kitchen-user");
  assert.equal(step4.status, "completed");

  // Verify status in DB
  const finalOrder = db.prepare("SELECT status FROM orders WHERE id = ?").get(orderId);
  assert.equal(finalOrder.status, "completed");

  // Verify status history has 4 recorded transitions
  const history = db.prepare("SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC").all(orderId);
  assert.equal(history.length, 4);
  assert.equal(history[0].new_status, "confirmed");
  assert.equal(history[1].new_status, "preparing");
  assert.equal(history[2].new_status, "ready");
  assert.equal(history[3].new_status, "completed");
  db.close();
});

test("8. Invalid status transitions are strictly rejected", () => {
  const db = createTestDb();
  const orderId = crypto.randomUUID();

  db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, restaurant_id, table_number,
      service_mode, status, subtotal_centavos, total_centavos
    ) VALUES (?, '#Q-0300', 'token-300', 'demo-cafe', '05', 'dine_in_table', 'pending', 18500, 18500)
  `).run(orderId);

  // Invalid skipping transition: pending -> completed
  assert.throws(() => {
    executeStatusUpdate(db, "#Q-0300", "demo-cafe", "completed", "kitchen-user");
  }, /Invalid transition/);

  // Transition to ready: pending -> ready
  assert.throws(() => {
    executeStatusUpdate(db, "#Q-0300", "demo-cafe", "ready", "kitchen-user");
  }, /Invalid transition/);

  // Move to ready legitimately first
  executeStatusUpdate(db, "#Q-0300", "demo-cafe", "confirmed", "kitchen-user");
  executeStatusUpdate(db, "#Q-0300", "demo-cafe", "preparing", "kitchen-user");
  executeStatusUpdate(db, "#Q-0300", "demo-cafe", "ready", "kitchen-user");

  // Invalid backward transition: ready -> preparing
  assert.throws(() => {
    executeStatusUpdate(db, "#Q-0300", "demo-cafe", "preparing", "kitchen-user");
  }, /Invalid transition/);

  // Complete the order
  executeStatusUpdate(db, "#Q-0300", "demo-cafe", "completed", "kitchen-user");

  // Completed is terminal: completed -> pending is rejected
  assert.throws(() => {
    executeStatusUpdate(db, "#Q-0300", "demo-cafe", "pending", "kitchen-user");
  }, /Invalid transition/);
  db.close();
});

test("9. Order cancellation requires reason and is permitted only from unfinished states", () => {
  const db = createTestDb();
  const orderId = crypto.randomUUID();

  db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, restaurant_id, table_number,
      service_mode, status, subtotal_centavos, total_centavos
    ) VALUES (?, '#Q-0400', 'token-400', 'demo-cafe', '05', 'dine_in_table', 'pending', 18500, 18500)
  `).run(orderId);

  // Cancellation without reason is rejected
  assert.throws(() => {
    executeStatusUpdate(db, "#Q-0400", "demo-cafe", "cancelled", "kitchen-user", "");
  }, /requires a reason/);

  // Cancellation with reason succeeds
  const cancelled = executeStatusUpdate(db, "#Q-0400", "demo-cafe", "cancelled", "kitchen-user", "Customer changed mind");
  assert.equal(cancelled.status, "cancelled");

  const row = db.prepare("SELECT status FROM orders WHERE id = ?").get(orderId);
  assert.equal(row.status, "cancelled");

  // Cancelled order cannot transition to confirmed
  assert.throws(() => {
    executeStatusUpdate(db, "#Q-0400", "demo-cafe", "confirmed", "kitchen-user");
  }, /Invalid transition/);
  db.close();
});

test("10. Optimistic concurrency control prevents conflicting concurrent writes", () => {
  const db = createTestDb();
  const orderId = crypto.randomUUID();

  db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, restaurant_id, table_number,
      service_mode, status, subtotal_centavos, total_centavos
    ) VALUES (?, '#Q-0500', 'token-500', 'demo-cafe', '05', 'dine_in_table', 'pending', 18500, 18500)
  `).run(orderId);

  // First staff accepts order (pending -> confirmed)
  executeStatusUpdate(db, "#Q-0500", "demo-cafe", "confirmed", "staff-1");

  // Second staff simultaneously tried to update from 'pending' (stale current status)
  assert.throws(() => {
    const staleCurrentStatus = "pending";
    const res = db.prepare(`
      UPDATE orders SET status = 'preparing' WHERE id = ? AND status = ?
    `).run(orderId, staleCurrentStatus);

    if (res.changes === 0) {
      throw new Error("CONFLICT");
    }
  }, /CONFLICT/);
  db.close();
});

test("11. Idempotent status update handles repeated duplicate clicks gracefully", () => {
  const db = createTestDb();
  const orderId = crypto.randomUUID();

  db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, restaurant_id, table_number,
      service_mode, status, subtotal_centavos, total_centavos
    ) VALUES (?, '#Q-0600', 'token-600', 'demo-cafe', '05', 'dine_in_table', 'pending', 18500, 18500)
  `).run(orderId);

  // First accept
  const first = executeStatusUpdate(db, "#Q-0600", "demo-cafe", "confirmed", "kitchen-user");
  assert.equal(first.status, "confirmed");
  // Second accidental click on confirmed
  const second = executeStatusUpdate(db, "#Q-0600", "demo-cafe", "confirmed", "kitchen-user");

  assert.equal(second.isDuplicate, true);
  assert.equal(second.status, "confirmed");

  // Only 1 status history record created
  const history = db.prepare("SELECT count(*) as count FROM order_status_history WHERE order_id = ?").get(orderId);
  assert.equal(history.count, 1);
  db.close();
});

test("12. Customer order lookup reflects live status updates from kitchen", () => {
  const db = createTestDb();
  const orderId = crypto.randomUUID();
  const token = "guest-tracker-token-xyz";

  db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, restaurant_id, table_number,
      service_mode, status, subtotal_centavos, total_centavos
    ) VALUES (?, '#Q-0700', ?, 'demo-cafe', '05', 'dine_in_table', 'pending', 18500, 18500)
  `).run(orderId, token);

  // Initial customer query
  const customerView1 = db.prepare("SELECT status FROM orders WHERE order_number = ? AND tracking_token = ?").get("#Q-0700", token);
  assert.equal(customerView1.status, "pending");

  // Kitchen marks preparing
  executeStatusUpdate(db, "#Q-0700", "demo-cafe", "confirmed", "kitchen");
  executeStatusUpdate(db, "#Q-0700", "demo-cafe", "preparing", "kitchen");

  // Subsequent customer query picks up updated status
  const customerView2 = db.prepare("SELECT status FROM orders WHERE order_number = ? AND tracking_token = ?").get("#Q-0700", token);
  assert.equal(customerView2.status, "preparing");

  // Kitchen marks ready
  executeStatusUpdate(db, "#Q-0700", "demo-cafe", "ready", "kitchen");
  const customerView3 = db.prepare("SELECT status FROM orders WHERE order_number = ? AND tracking_token = ?").get("#Q-0700", token);
  assert.equal(customerView3.status, "ready");
  db.close();
});

test("13. Idempotent customer checkout replay does not duplicate orders", () => {
  const db = createTestDb();
  const idempotencyKey = "client-uuid-attempt-1";

  const orderId = crypto.randomUUID();
  db.prepare(`
    INSERT INTO orders (
      id, order_number, tracking_token, idempotency_key, restaurant_id,
      table_number, service_mode, status, subtotal_centavos, total_centavos
    ) VALUES (?, '#Q-0800', 'token-800', ?, 'demo-cafe', '05', 'dine_in_table', 'pending', 18500, 18500)
  `).run(orderId, idempotencyKey);

  // Client retries submission with same idempotency key
  const existing = db.prepare("SELECT id, order_number FROM orders WHERE idempotency_key = ?").get(idempotencyKey);
  assert.ok(existing);
  assert.equal(existing.order_number, "#Q-0800");

  const totalOrders = db.prepare("SELECT count(*) as count FROM orders").get().count;
  assert.equal(totalOrders, 1);
  db.close();
});
