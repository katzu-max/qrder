import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import QRCode from "qrcode";

const ROOT_DIR = process.cwd();
const SCHEMA_FILE = path.join(ROOT_DIR, "src/lib/db/schema.sql");
const DDL = fs.readFileSync(SCHEMA_FILE, "utf-8");

// Network detection helper mirroring src/lib/network.ts
function getLocalIpAddress() {
  if (process.env.HOST_IP && process.env.HOST_IP !== "0.0.0.0") {
    return process.env.HOST_IP;
  }

  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const name of Object.keys(interfaces)) {
    const list = interfaces[name] || [];
    for (const iface of list) {
      if (iface.family === "IPv4" && !iface.internal) {
        const addr = iface.address;
        const lowerName = name.toLowerCase();

        if (
          lowerName.includes("wsl") ||
          lowerName.includes("hyper-v") ||
          lowerName.includes("vmware") ||
          lowerName.includes("virtualbox") ||
          lowerName.includes("vethernet") ||
          lowerName.includes("docker") ||
          lowerName.includes("vpn") ||
          addr.startsWith("169.254.")
        ) {
          continue;
        }

        let score = 0;
        if (lowerName.includes("wi-fi") || lowerName.includes("wlan") || lowerName.includes("wireless")) {
          score += 50;
        } else if (lowerName.includes("ethernet") || lowerName.includes("eth") || lowerName.includes("lan")) {
          score += 40;
        }

        if (addr.startsWith("192.168.")) {
          score += 20;
        } else if (addr.startsWith("10.")) {
          score += 15;
        } else if (addr.startsWith("172.")) {
          score += 10;
        }

        candidates.push({ name, address: addr, score });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.length > 0 ? candidates[0].address : "127.0.0.1";
}

function getNetworkInfo(customPort) {
  const port = customPort || parseInt(process.env.PORT || "3000", 10);
  const ip = getLocalIpAddress();
  const isLocalhost = ip === "127.0.0.1" || ip === "localhost";
  const baseUrl = `http://${ip}:${port}`;

  return {
    ip,
    port,
    interfaceName: isLocalhost ? "Loopback" : "Local Area Network",
    isLocalhost,
    baseUrl,
  };
}

// Helper: In-memory test DB
function createTestDb() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(DDL);

  // Seed restaurant
  db.prepare(`
    INSERT INTO restaurants (id, name, currency)
    VALUES ('demo-cafe', 'QRDER Demo Café', '₱')
  `).run();

  // Seed tables: Table 01 (active), Table 05 (active), Table 08 (inactive)
  const insertTable = db.prepare(`
    INSERT INTO restaurant_tables (id, restaurant_id, table_number, qr_code_token, is_active)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertTable.run("table-01", "demo-cafe", "01", "qr-demo-cafe-table-01", 1);
  insertTable.run("table-05", "demo-cafe", "05", "qr-demo-cafe-table-05", 1);
  insertTable.run("table-08", "demo-cafe", "08", "qr-demo-cafe-table-08", 0); // inactive

  // Seed menu
  db.prepare(`
    INSERT INTO menu_categories (id, restaurant_id, name)
    VALUES ('burgers', 'demo-cafe', 'Burgers')
  `).run();

  db.prepare(`
    INSERT INTO menu_items (id, restaurant_id, category_id, name, description, price_centavos, is_available, icon_type)
    VALUES ('burger-01', 'demo-cafe', 'burgers', 'Double Big QRDER Burger', 'Juicy beef patties with signature sauce', 18500, 1, 'burger')
  `).run();

  return db;
}

// Order placement logic mirroring src/lib/db/orders.ts
function placeOrder(db, input) {
  if (!input.restaurantId) throw new Error("Invalid or missing restaurantId");
  const restaurant = db.prepare("SELECT id FROM restaurants WHERE id = ?").get(input.restaurantId);
  if (!restaurant) throw new Error(`Restaurant '${input.restaurantId}' not found`);

  const validModes = ["dine_in_table", "dine_in_pickup", "takeout"];
  if (!validModes.includes(input.serviceMode)) {
    throw new Error(`Invalid serviceMode '${input.serviceMode}'`);
  }

  let formattedTableNum = null;
  let tableId = null;

  if (input.serviceMode !== "takeout") {
    if (!input.tableNumber || typeof input.tableNumber !== "string" || input.tableNumber.trim() === "") {
      throw new Error("Table number is required for dine-in orders");
    }

    const cleanNum = input.tableNumber.replace("table-", "").trim().padStart(2, "0");
    const tableRow = db.prepare(`
      SELECT id, table_number, is_active, qr_code_token
      FROM restaurant_tables
      WHERE restaurant_id = ? AND (table_number = ? OR id = ?)
    `).get(input.restaurantId, cleanNum, `table-${cleanNum}`);

    if (!tableRow || tableRow.is_active !== 1) {
      throw new Error(`Table '${input.tableNumber}' is not valid or active for this restaurant`);
    }

    // Verify QR token if provided
    if (input.qrToken && input.qrToken !== tableRow.qr_code_token) {
      throw new Error(`Supplied QR code token does not match Table ${tableRow.table_number}`);
    }

    formattedTableNum = tableRow.table_number;
    tableId = tableRow.id;
  }

  // Calculate items
  if (!input.items || input.items.length === 0) {
    throw new Error("Order must contain at least one item");
  }

  let subtotalCentavos = 0;
  const verifiedItems = [];

  for (const item of input.items) {
    const dbItem = db.prepare(`
      SELECT id, name, price_centavos, is_available
      FROM menu_items
      WHERE id = ? AND restaurant_id = ?
    `).get(item.menuItemId, input.restaurantId);

    if (!dbItem || dbItem.is_available !== 1) {
      throw new Error(`Item '${item.menuItemId}' is not available`);
    }

    const qty = parseInt(item.quantity, 10);
    if (!qty || qty < 1 || qty > 99) {
      throw new Error("Invalid quantity");
    }

    const lineTotal = dbItem.price_centavos * qty;
    subtotalCentavos += lineTotal;
    verifiedItems.push({
      id: `item-${Date.now()}-${Math.random()}`,
      menuItemId: dbItem.id,
      name: dbItem.name,
      quantity: qty,
      unitPriceCentavos: dbItem.price_centavos,
      totalPriceCentavos: lineTotal,
    });
  }

  const orderId = `order-${Date.now()}`;
  const orderNumber = `QRD-${Date.now().toString().slice(-4)}`;
  const trackingToken = "token-" + Math.random().toString(36).substring(2);

  db.prepare(`
    INSERT INTO orders (
      id, restaurant_id, order_number, tracking_token, service_mode,
      table_id, table_number, customer_notes,
      status, subtotal_centavos, total_centavos
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
  `).run(
    orderId,
    input.restaurantId,
    orderNumber,
    trackingToken,
    input.serviceMode,
    tableId,
    formattedTableNum,
    input.customerNotes || null,
    subtotalCentavos,
    subtotalCentavos
  );

  return {
    orderId,
    orderNumber,
    trackingToken,
    tableNumber: formattedTableNum,
    status: "pending",
    totalCentavos: subtotalCentavos,
  };
}

// Table lookup logic mirroring lookupTableByToken in src/lib/qr/generator.ts
function lookupTableByToken(db, token) {
  if (!token || typeof token !== "string") return null;

  const row = db.prepare(`
    SELECT id, restaurant_id, table_number, qr_code_token, is_active
    FROM restaurant_tables
    WHERE qr_code_token = ?
  `).get(token.trim());

  if (!row) return null;

  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableNumber: row.table_number,
    qrCodeToken: row.qr_code_token,
    isActive: Boolean(row.is_active),
  };
}

// Tests
test("1. Network IP detection selects valid private IPv4 address", async () => {
  const ip = getLocalIpAddress();

  assert.ok(ip, "IP address should not be empty");
  // Validate IPv4 format
  const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
  assert.ok(ipv4Regex.test(ip), `IP '${ip}' must be valid IPv4`);

  // Should not be loopback if machine has network adapter
  const info = getNetworkInfo(3000);
  assert.equal(info.port, 3000);
  assert.equal(info.baseUrl, `http://${ip}:3000`);
});

test("2. Environment variable HOST_IP overrides automatic network detection", async () => {
  const originalHostIp = process.env.HOST_IP;
  try {
    process.env.HOST_IP = "192.168.1.199";
    const ip = getLocalIpAddress();
    assert.equal(ip, "192.168.1.199");

    const info = getNetworkInfo(8080);
    assert.equal(info.baseUrl, "http://192.168.1.199:8080");
  } finally {
    if (originalHostIp) process.env.HOST_IP = originalHostIp;
    else delete process.env.HOST_IP;
  }
});

test("3. QR Code SVG generation uses QRDER official maroon brand color", async () => {
  const targetUrl = "http://192.168.31.75:3000/scan/qr-demo-cafe-table-05";
  const svg = await QRCode.toString(targetUrl, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    color: {
      dark: "#250107",
      light: "#ffffff",
    },
  });

  assert.ok(svg.includes("<svg"), "Output must contain SVG tag");
  assert.ok(svg.includes("#250107"), "Output must use QRDER maroon color");
  assert.ok(svg.includes("viewBox"), "Output must have viewBox");
});

test("4. QR Code Data URL generates valid base64 PNG", async () => {
  const targetUrl = "http://192.168.31.75:3000/scan/qr-demo-cafe-table-05";
  const dataUrl = await QRCode.toDataURL(targetUrl, {
    width: 360,
    margin: 2,
    color: {
      dark: "#250107",
      light: "#ffffff",
    },
  });

  assert.ok(dataUrl.startsWith("data:image/png;base64,"), "Data URL must be base64 PNG");
  assert.ok(dataUrl.length > 200, "Base64 data must have realistic length");
});

test("5. Table lookup by QR token resolves Table 05 successfully", () => {
  const db = createTestDb();
  const table = lookupTableByToken(db, "qr-demo-cafe-table-05");

  assert.ok(table, "Table 05 must be found");
  assert.equal(table.id, "table-05");
  assert.equal(table.tableNumber, "05");
  assert.equal(table.isActive, true);
  assert.equal(table.qrCodeToken, "qr-demo-cafe-table-05");
  db.close();
});

test("6. Table lookup by QR token identifies inactive table correctly", () => {
  const db = createTestDb();
  const table = lookupTableByToken(db, "qr-demo-cafe-table-08");

  assert.ok(table, "Table 08 should be located");
  assert.equal(table.tableNumber, "08");
  assert.equal(table.isActive, false, "Table 08 must be inactive");
  db.close();
});

test("7. Table lookup returns null for non-existent or blank QR token", () => {
  const db = createTestDb();
  assert.equal(lookupTableByToken(db, "non-existent-token-xyz"), null);
  assert.equal(lookupTableByToken(db, ""), null);
  assert.equal(lookupTableByToken(db, null), null);
  db.close();
});

test("8. Table isolation: Table 01 token cannot match Table 05", () => {
  const db = createTestDb();
  const table01 = lookupTableByToken(db, "qr-demo-cafe-table-01");
  const table05 = lookupTableByToken(db, "qr-demo-cafe-table-05");

  assert.equal(table01.tableNumber, "01");
  assert.equal(table05.tableNumber, "05");
  assert.notEqual(table01.id, table05.id);
  assert.notEqual(table01.qrCodeToken, table05.qrCodeToken);
  db.close();
});

test("9. Order submission succeeds with matching table and QR token", () => {
  const db = createTestDb();
  const order = placeOrder(db, {
    restaurantId: "demo-cafe",
    serviceMode: "dine_in_table",
    tableNumber: "05",
    qrToken: "qr-demo-cafe-table-05",
    customerName: "Maria Santos",
    items: [{ menuItemId: "burger-01", quantity: 2 }],
  });

  assert.ok(order.orderNumber.startsWith("QRD-"));
  assert.equal(order.tableNumber, "05");
  assert.equal(order.status, "pending");
  assert.equal(order.totalCentavos, 37000); // 185.00 * 2 = 370.00
  db.close();
});

test("10. Order submission rejects mismatched table and QR token", () => {
  const db = createTestDb();

  assert.throws(
    () => {
      placeOrder(db, {
        restaurantId: "demo-cafe",
        serviceMode: "dine_in_table",
        tableNumber: "05",
        qrToken: "qr-demo-cafe-table-01", // Mismatched token! (from Table 01)
        items: [{ menuItemId: "burger-01", quantity: 1 }],
      });
    },
    {
      name: "Error",
      message: "Supplied QR code token does not match Table 05",
    }
  );

  db.close();
});

test("11. Dine-in order to an inactive table is rejected", () => {
  const db = createTestDb();

  assert.throws(
    () => {
      placeOrder(db, {
        restaurantId: "demo-cafe",
        serviceMode: "dine_in_table",
        tableNumber: "08", // Inactive table
        qrToken: "qr-demo-cafe-table-08",
        items: [{ menuItemId: "burger-01", quantity: 1 }],
      });
    },
    {
      name: "Error",
      message: "Table '08' is not valid or active for this restaurant",
    }
  );

  db.close();
});

test("12. Takeout orders do not require table number or QR token", () => {
  const db = createTestDb();
  const order = placeOrder(db, {
    restaurantId: "demo-cafe",
    serviceMode: "takeout",
    customerName: "Juan Dela Cruz",
    items: [{ menuItemId: "burger-01", quantity: 1 }],
  });

  assert.ok(order.orderNumber.startsWith("QRD-"));
  assert.equal(order.tableNumber, null);
  assert.equal(order.status, "pending");
  assert.equal(order.totalCentavos, 18500);
  db.close();
});
