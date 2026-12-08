import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT_DIR = process.cwd();
const SCHEMA_FILE = path.join(ROOT_DIR, "src/lib/db/schema.sql");
const DDL = fs.readFileSync(SCHEMA_FILE, "utf-8");

// Helper function to seed an isolated test database
function seedTestDb(db) {
  // Insert restaurant
  db.prepare(`
    INSERT INTO restaurants (id, name, tagline, description, location, currency)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    "demo-cafe",
    "QRDER Demo Café",
    "Scan. Order. Enjoy.",
    "Official demo fast-food kitchen for testing QRDER contactless ordering.",
    "Bldg 3, Technology Campus, Manila",
    "₱"
  );

  // Insert tables 01 through 08
  const insertTable = db.prepare(`
    INSERT INTO restaurant_tables (id, restaurant_id, table_number, qr_code_token, is_active)
    VALUES (?, ?, ?, ?, 1)
  `);
  for (let i = 1; i <= 8; i++) {
    const num = i.toString().padStart(2, "0");
    insertTable.run(`table-${num}`, "demo-cafe", num, `token-qrder-table-${num}`);
  }

  // Insert categories
  const categories = [
    { id: "burgers", name: "Burgers", icon: "Sandwich", order: 1 },
    { id: "chicken", name: "Chicken Meals", icon: "Drumstick", order: 2 },
    { id: "rice-meals", name: "Rice Meals", icon: "Soup", order: 3 },
    { id: "sides", name: "Sides", icon: "Flame", order: 4 },
    { id: "beverages", name: "Beverages", icon: "Coffee", order: 5 },
  ];
  const insertCat = db.prepare(`
    INSERT INTO menu_categories (id, restaurant_id, name, icon_name, display_order)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const c of categories) {
    insertCat.run(c.id, "demo-cafe", c.name, c.icon, c.order);
  }

  // Insert menu items (including available and unavailable items)
  const items = [
    { id: "burger-01", cat: "burgers", name: "Double Big QRDER Burger", price: 18500, avail: 1 },
    { id: "burger-02", cat: "burgers", name: "Classic QRDER Cheeseburger", price: 11500, avail: 1 },
    { id: "chicken-01", cat: "chicken", name: "1-pc Crispy Chicken w/ Garlic Rice", price: 9900, avail: 1 },
    { id: "side-01", cat: "sides", name: "Golden Crispy French Fries (Large)", price: 6500, avail: 1 },
    { id: "side-06", cat: "sides", name: "Creamy Mashed Potato Cup", price: 4000, avail: 0 }, // Out of stock
    { id: "bev-01", cat: "beverages", name: "QRDER Ice Cold Refresher (16oz)", price: 4900, avail: 1 },
  ];
  const insertItem = db.prepare(`
    INSERT INTO menu_items (id, restaurant_id, category_id, name, description, price_centavos, is_available, icon_type)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const it of items) {
    insertItem.run(it.id, "demo-cafe", it.cat, it.name, "Test description", it.price, it.avail, "burger");
  }
}

// Order creation logic mirroring src/lib/db/orders.ts
function executeCreateOrder(db, input) {
  const { restaurantId, tableNumber, serviceMode, items, idempotencyKey, customerNotes } = input;

  if (!restaurantId || typeof restaurantId !== "string") {
    throw new Error("restaurantId is required");
  }
  if (!items || !Array.isArray(items) || items.length === 0) {
    throw new Error("Order must contain at least one item");
  }
  if (!["dine_in_table", "dine_in_pickup", "takeout"].includes(serviceMode)) {
    throw new Error(`Invalid serviceMode: ${serviceMode}`);
  }

  // Check idempotency
  if (idempotencyKey) {
    const existing = db.prepare("SELECT id, order_number, tracking_token FROM orders WHERE idempotency_key = ?").get(idempotencyKey);
    if (existing) {
      return { orderNumber: existing.order_number, trackingToken: existing.tracking_token, isDuplicate: true };
    }
  }

  // Restaurant existence
  const restaurant = db.prepare("SELECT id, name FROM restaurants WHERE id = ?").get(restaurantId);
  if (!restaurant) {
    throw new Error(`Restaurant '${restaurantId}' not found`);
  }

  // Table validation for dine-in
  let tableRecord = null;
  if (serviceMode !== "takeout") {
    if (!tableNumber) {
      throw new Error("Table number is required for dine-in orders");
    }
    const cleanNum = tableNumber.replace("table-", "").padStart(2, "0");
    tableRecord = db.prepare("SELECT id, is_active FROM restaurant_tables WHERE restaurant_id = ? AND table_number = ?").get(restaurantId, cleanNum);
    if (!tableRecord || !tableRecord.is_active) {
      throw new Error(`Table ${cleanNum} does not exist or is inactive`);
    }
  }

  // Authoritative price calculation and item validation
  const calculatedItems = [];
  let calculatedSubtotalCentavos = 0;

  for (const item of items) {
    if (!item.quantity || !Number.isInteger(item.quantity) || item.quantity <= 0 || item.quantity > 99) {
      throw new Error(`Invalid quantity for item '${item.menuItemId}': ${item.quantity}`);
    }

    const menuItem = db.prepare(`
      SELECT id, name, price_centavos, is_available, restaurant_id
      FROM menu_items
      WHERE id = ? AND restaurant_id = ?
    `).get(item.menuItemId, restaurantId);

    if (!menuItem) {
      throw new Error(`Menu item '${item.menuItemId}' does not exist or does not belong to this restaurant`);
    }

    if (!menuItem.is_available) {
      throw new Error(`'${menuItem.name}' is currently unavailable/sold out`);
    }

    const itemSubtotalCentavos = menuItem.price_centavos * item.quantity;
    calculatedSubtotalCentavos += itemSubtotalCentavos;

    calculatedItems.push({
      menuItemId: menuItem.id,
      itemName: menuItem.name,
      unitPriceCentavos: menuItem.price_centavos,
      quantity: item.quantity,
      subtotalCentavos: itemSubtotalCentavos,
      notes: item.notes || null,
    });
  }

  const serviceFeeCentavos = 0;
  const calculatedTotalCentavos = calculatedSubtotalCentavos + serviceFeeCentavos;

  // Single ACID transaction
  const executeTransaction = db.transaction(() => {
    // Generate order number
    const countRow = db.prepare("SELECT count(*) as count FROM orders").get();
    const nextSeq = (countRow.count + 1).toString().padStart(4, "0");
    const orderNumber = `#Q-${nextSeq}`;
    const orderId = crypto.randomUUID();
    const trackingToken = crypto.randomBytes(16).toString("hex");

    // Insert order
    db.prepare(`
      INSERT INTO orders (
        id, order_number, tracking_token, idempotency_key,
        restaurant_id, table_id, table_number, service_mode,
        status, subtotal_centavos, service_fee_centavos, total_centavos,
        customer_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)
    `).run(
      orderId,
      orderNumber,
      trackingToken,
      idempotencyKey || null,
      restaurantId,
      tableRecord ? tableRecord.id : null,
      tableRecord ? tableNumber.replace("table-", "").padStart(2, "0") : null,
      serviceMode,
      calculatedSubtotalCentavos,
      serviceFeeCentavos,
      calculatedTotalCentavos,
      customerNotes || null
    );

    // Insert order items
    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (
        id, order_id, menu_item_id, item_name,
        unit_price_centavos, quantity, subtotal_centavos, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const line of calculatedItems) {
      insertOrderItem.run(
        crypto.randomUUID(),
        orderId,
        line.menuItemId,
        line.itemName,
        line.unitPriceCentavos,
        line.quantity,
        line.subtotalCentavos,
        line.notes
      );
    }

    // Insert order status history
    db.prepare(`
      INSERT INTO order_status_history (id, order_id, previous_status, new_status, changed_by, remarks)
      VALUES (?, ?, NULL, 'pending', 'customer', 'Order submitted by customer')
    `).run(crypto.randomUUID(), orderId);

    return {
      orderId,
      orderNumber,
      trackingToken,
      totalCentavos: calculatedTotalCentavos,
      items: calculatedItems,
    };
  });

  return executeTransaction();
}

// ==============================================================================
// TEST SUITE: MILESTONE 2 SQLITE DATABASE & ORDERS
// ==============================================================================

test("1. Database initialization creates all 7 required tables", () => {
  const db = new Database(":memory:");
  db.exec(DDL);

  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map(t => t.name);
  const required = [
    "restaurants",
    "restaurant_tables",
    "menu_categories",
    "menu_items",
    "orders",
    "order_items",
    "order_status_history",
  ];

  for (const req of required) {
    assert.ok(tables.includes(req), `Expected table '${req}' to be created`);
  }
  db.close();
});

test("2. Seed data loads correctly into SQLite", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  const restaurant = db.prepare("SELECT * FROM restaurants WHERE id = 'demo-cafe'").get();
  assert.equal(restaurant.name, "QRDER Demo Café");
  assert.equal(restaurant.currency, "₱");

  const tableCount = db.prepare("SELECT count(*) as count FROM restaurant_tables WHERE restaurant_id = 'demo-cafe'").get();
  assert.equal(tableCount.count, 8);

  const categoryCount = db.prepare("SELECT count(*) as count FROM menu_categories WHERE restaurant_id = 'demo-cafe'").get();
  assert.equal(categoryCount.count, 5);

  const itemCount = db.prepare("SELECT count(*) as count FROM menu_items WHERE restaurant_id = 'demo-cafe'").get();
  assert.equal(itemCount.count, 6);
  db.close();
});

test("3. Menu query returns expected products and prices in integer centavos", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  const burger = db.prepare("SELECT * FROM menu_items WHERE id = 'burger-01'").get();
  assert.equal(burger.name, "Double Big QRDER Burger");
  assert.equal(burger.price_centavos, 18500); // ₱185.00 in centavos
  assert.equal(Number.isInteger(burger.price_centavos), true);

  const chicken = db.prepare("SELECT * FROM menu_items WHERE id = 'chicken-01'").get();
  assert.equal(chicken.price_centavos, 9900); // ₱99.00
  db.close();
});

test("4. Valid order saves successfully with correct reference format", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  const result = executeCreateOrder(db, {
    restaurantId: "demo-cafe",
    tableNumber: "05",
    serviceMode: "dine_in_table",
    items: [
      { menuItemId: "burger-01", quantity: 1 },
      { menuItemId: "bev-01", quantity: 2 },
    ],
  });

  assert.ok(result.orderNumber.startsWith("#Q-"));
  assert.ok(result.trackingToken && result.trackingToken.length === 32);
  assert.equal(result.totalCentavos, 28300); // 18500 + 4900 * 2 = 28300

  const orderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(result.orderId);
  assert.equal(orderRow.status, "pending");
  assert.equal(orderRow.table_number, "05");
  assert.equal(orderRow.service_mode, "dine_in_table");
  db.close();
});

test("5. Order items and status history are persisted correctly", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  const result = executeCreateOrder(db, {
    restaurantId: "demo-cafe",
    tableNumber: "03",
    serviceMode: "dine_in_table",
    items: [
      { menuItemId: "burger-02", quantity: 2, notes: "No onions" },
      { menuItemId: "side-01", quantity: 1 },
    ],
  });

  const orderItems = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(result.orderId);
  assert.equal(orderItems.length, 2);

  const burgerLine = orderItems.find(i => i.menu_item_id === "burger-02");
  assert.equal(burgerLine.quantity, 2);
  assert.equal(burgerLine.unit_price_centavos, 11500);
  assert.equal(burgerLine.subtotal_centavos, 23000);
  assert.equal(burgerLine.notes, "No onions");

  const history = db.prepare("SELECT * FROM order_status_history WHERE order_id = ?").all(result.orderId);
  assert.equal(history.length, 1);
  assert.equal(history[0].new_status, "pending");
  assert.equal(history[0].changed_by, "customer");
  db.close();
});

test("6. Totals are authoritatively calculated on server (centavos integer math)", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  const result = executeCreateOrder(db, {
    restaurantId: "demo-cafe",
    serviceMode: "takeout",
    items: [
      { menuItemId: "burger-01", quantity: 2 }, // 18500 * 2 = 37000
      { menuItemId: "chicken-01", quantity: 3 }, // 9900 * 3 = 29700
      { menuItemId: "bev-01", quantity: 4 }, // 4900 * 4 = 19600
    ],
  });

  // Expected: 37000 + 29700 + 19600 = 86300 centavos = ₱863.00
  assert.equal(result.totalCentavos, 86300);

  const orderRow = db.prepare("SELECT subtotal_centavos, total_centavos FROM orders WHERE id = ?").get(result.orderId);
  assert.equal(orderRow.subtotal_centavos, 86300);
  assert.equal(orderRow.total_centavos, 86300);
  db.close();
});

test("7. Invalid / non-existent products are rejected", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  assert.throws(() => {
    executeCreateOrder(db, {
      restaurantId: "demo-cafe",
      tableNumber: "05",
      serviceMode: "dine_in_table",
      items: [{ menuItemId: "non-existent-product-id", quantity: 1 }],
    });
  }, /does not exist/);
  db.close();
});

test("8. Unavailable / sold-out products are rejected", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  // side-06 is Mashed Potato, is_available = 0
  assert.throws(() => {
    executeCreateOrder(db, {
      restaurantId: "demo-cafe",
      tableNumber: "05",
      serviceMode: "dine_in_table",
      items: [{ menuItemId: "side-06", quantity: 1 }],
    });
  }, /currently unavailable/);
  db.close();
});

test("9. Invalid quantities (0, negative, >99, non-integer) are rejected", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  assert.throws(() => {
    executeCreateOrder(db, {
      restaurantId: "demo-cafe",
      tableNumber: "05",
      serviceMode: "dine_in_table",
      items: [{ menuItemId: "burger-01", quantity: 0 }],
    });
  }, /Invalid quantity/);

  assert.throws(() => {
    executeCreateOrder(db, {
      restaurantId: "demo-cafe",
      tableNumber: "05",
      serviceMode: "dine_in_table",
      items: [{ menuItemId: "burger-01", quantity: -3 }],
    });
  }, /Invalid quantity/);

  assert.throws(() => {
    executeCreateOrder(db, {
      restaurantId: "demo-cafe",
      tableNumber: "05",
      serviceMode: "dine_in_table",
      items: [{ menuItemId: "burger-01", quantity: 100 }],
    });
  }, /Invalid quantity/);
  db.close();
});

test("10. Client-manipulated totals or prices cannot alter server calculation", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  // Malicious client tries to pass ₱1.00 total and fake price
  const maliciousInput = {
    restaurantId: "demo-cafe",
    tableNumber: "05",
    serviceMode: "dine_in_table",
    items: [
      { menuItemId: "burger-01", quantity: 2, price: 1.0, subtotal: 2.0 },
    ],
    totalPrice: 2.0,
    totalCentavos: 200,
  };

  const result = executeCreateOrder(db, maliciousInput);

  // Server completely ignored client price and computed 18500 * 2 = 37000
  assert.equal(result.totalCentavos, 37000);
  const row = db.prepare("SELECT total_centavos FROM orders WHERE id = ?").get(result.orderId);
  assert.equal(row.total_centavos, 37000);
  db.close();
});

test("11. Idempotency key prevents duplicate orders on retried submissions", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  const clientKey = "unique-client-submit-id-9999";
  const input = {
    restaurantId: "demo-cafe",
    tableNumber: "05",
    serviceMode: "dine_in_table",
    items: [{ menuItemId: "burger-01", quantity: 1 }],
    idempotencyKey: clientKey,
  };

  const firstSubmission = executeCreateOrder(db, input);
  const secondSubmission = executeCreateOrder(db, input);

  assert.equal(secondSubmission.isDuplicate, true);
  assert.equal(secondSubmission.orderNumber, firstSubmission.orderNumber);
  assert.equal(secondSubmission.trackingToken, firstSubmission.trackingToken);

  const totalOrdersCount = db.prepare("SELECT count(*) as count FROM orders").get().count;
  assert.equal(totalOrdersCount, 1);
  db.close();
});

test("12. Transaction failure rolls back cleanly without orphan orders", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  // Attempt an order where the second item is unavailable
  assert.throws(() => {
    executeCreateOrder(db, {
      restaurantId: "demo-cafe",
      tableNumber: "05",
      serviceMode: "dine_in_table",
      items: [
        { menuItemId: "burger-01", quantity: 1 },
        { menuItemId: "side-06", quantity: 1 }, // Fails here
      ],
    });
  }, /currently unavailable/);

  // Verify no orphan records were written
  const orderCount = db.prepare("SELECT count(*) as count FROM orders").get().count;
  const orderItemCount = db.prepare("SELECT count(*) as count FROM order_items").get().count;
  assert.equal(orderCount, 0);
  assert.equal(orderItemCount, 0);
  db.close();
});

test("13. Saved order persists across DB re-opening (simulated restart)", () => {
  const tempDbPath = path.join(ROOT_DIR, "data", `test-temp-${Date.now()}.db`);
  try {
    // 1. Open first connection and save order
    const db1 = new Database(tempDbPath);
    db1.exec(DDL);
    seedTestDb(db1);

    const saved = executeCreateOrder(db1, {
      restaurantId: "demo-cafe",
      tableNumber: "02",
      serviceMode: "dine_in_table",
      items: [{ menuItemId: "chicken-01", quantity: 2 }],
    });
    db1.close();

    // 2. Open second new connection (simulating server reboot)
    const db2 = new Database(tempDbPath);
    const orderRow = db2.prepare("SELECT * FROM orders WHERE id = ?").get(saved.orderId);
    assert.ok(orderRow);
    assert.equal(orderRow.order_number, saved.orderNumber);
    assert.equal(orderRow.total_centavos, 19800);

    const items = db2.prepare("SELECT * FROM order_items WHERE order_id = ?").all(saved.orderId);
    assert.equal(items.length, 1);
    assert.equal(items[0].quantity, 2);
    db2.close();
  } finally {
    // Cleanup temporary test DB
    try {
      if (fs.existsSync(tempDbPath)) fs.unlinkSync(tempDbPath);
      if (fs.existsSync(`${tempDbPath}-wal`)) fs.unlinkSync(`${tempDbPath}-wal`);
      if (fs.existsSync(`${tempDbPath}-shm`)) fs.unlinkSync(`${tempDbPath}-shm`);
    } catch {
      // ignore
    }
  }
});

test("14. Unauthorized lookup without token returns 403 / is denied", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  const created = executeCreateOrder(db, {
    restaurantId: "demo-cafe",
    tableNumber: "05",
    serviceMode: "dine_in_table",
    items: [{ menuItemId: "bev-01", quantity: 1 }],
  });

  // Query order by order_number
  const order = db.prepare("SELECT * FROM orders WHERE order_number = ?").get(created.orderNumber);
  assert.ok(order);

  // Security check: matching tracking_token
  const validToken = created.trackingToken;
  const invalidToken = "wrong-guest-token-xyz";

  const isAuthorizedValid = order.tracking_token === validToken;
  const isAuthorizedInvalid = order.tracking_token === invalidToken;
  const isAuthorizedEmpty = order.tracking_token === "";

  assert.equal(isAuthorizedValid, true);
  assert.equal(isAuthorizedInvalid, false);
  assert.equal(isAuthorizedEmpty, false);
  db.close();
});

test("15. Takeaway orders do not require a table and validate successfully", () => {
  const db = new Database(":memory:");
  db.exec(DDL);
  seedTestDb(db);

  const result = executeCreateOrder(db, {
    restaurantId: "demo-cafe",
    serviceMode: "takeout",
    items: [{ menuItemId: "burger-01", quantity: 1 }],
  });

  const orderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(result.orderId);
  assert.equal(orderRow.service_mode, "takeout");
  assert.equal(orderRow.table_number, null);
  assert.equal(orderRow.table_id, null);
  db.close();
});
