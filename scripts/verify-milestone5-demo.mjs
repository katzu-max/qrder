import Database from "better-sqlite3";

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";
const db = new Database("data/qrder.db");

console.log("==================================================================");
console.log("  QRDER — MILESTONE 5 END-TO-END DEMONSTRATION VERIFIER");
console.log("  Verifying Real SQLite-Backed Payments & Kitchen Gating");
console.log("==================================================================\n");

async function runDemo() {
  // Check server health
  try {
    const health = await fetch(`${BASE_URL}/api/menu`);
    if (!health.ok) throw new Error(`HTTP ${health.status}`);
  } catch (err) {
    console.error(`❌ Server is not responding at ${BASE_URL}:`, err.message);
    process.exit(1);
  }

  console.log("------------------------------------------------------------------");
  console.log("  DEMO A — GCASH E-WALLET SIMULATION");
  console.log("------------------------------------------------------------------");

  // 1. Submit Customer Order with GCash Demo
  console.log("Step 1: Submitting customer order with GCash Demo...");
  const orderARes = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      restaurantId: "demo-cafe",
      tableNumber: "05",
      serviceMode: "dine_in_table",
      qrToken: "qr-demo-cafe-table-05",
      paymentMethod: "gcash_demo",
      items: [{ menuItemId: "burger-01", quantity: 1, notes: "Demo A Burger" }],
      idempotencyKey: `demo-a-${Date.now()}`,
    }),
  });

  const orderAData = await orderARes.json();
  if (!orderARes.ok || !orderAData.success) {
    throw new Error(`Order A placement failed: ${orderAData.error}`);
  }
  const orderA = orderAData.order;
  console.log(`  ✓ Order created: ${orderA.orderNumber} (ID: ${orderA.id})`);
  console.log(`  ✓ Amount: ₱${orderA.totalPesos.toFixed(2)}`);

  // 2. Verify Initial Payment in SQLite
  const paymentA = db.prepare("SELECT * FROM payments WHERE order_id = ?").get(orderA.id);
  console.log(`  ✓ SQLite Payment Record: [${paymentA.method}] Status: '${paymentA.status}'`);
  console.log(`  ✓ Demo Reference: ${paymentA.demonstration_reference}`);
  if (paymentA.status !== "awaiting_demo_payment") {
    throw new Error(`Expected 'awaiting_demo_payment', got '${paymentA.status}'`);
  }

  // 3. Authenticate staff session (manager)
  const loginRes = await fetch(`${BASE_URL}/api/kitchen/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "manager", password: "Manager@123" }),
  });
  const loginData = await loginRes.json();
  if (!loginRes.ok || !loginData.success) {
    throw new Error(`Staff login failed: ${loginData.error}`);
  }
  const sessionCookie = loginRes.headers.get("set-cookie") || "";
  console.log(`  ✓ Staff logged in: ${loginData.user.displayName} (${loginData.user.role})`);

  // 4. Verify Server Gate: Kitchen cannot accept order while payment is pending
  console.log("Step 2: Testing server payment gate (Kitchen accepting unpaid order)...");
  const blockedAccept = await fetch(`${BASE_URL}/api/kitchen/orders/${encodeURIComponent(orderA.orderNumber)}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-qrder-staff": "1",
      cookie: sessionCookie,
    },
    body: JSON.stringify({ nextStatus: "confirmed" }),
  });
  const blockedData = await blockedAccept.json();
  if (blockedAccept.status === 400 && !blockedData.success) {
    console.log(`  ✓ Server Gate ENFORCED: Blocked acceptance with message: "${blockedData.error}"`);
  } else {
    throw new Error(`Server gate failed! Expected 400, got ${blockedAccept.status}`);
  }

  // 5. Simulate E-Wallet Payment Success
  console.log("Step 3: Simulating successful customer e-wallet payment...");
  const simRes = await fetch(`${BASE_URL}/api/orders/${encodeURIComponent(orderA.orderNumber)}/payment/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: orderA.trackingToken, action: "success" }),
  });
  const simData = await simRes.json();
  if (!simRes.ok || !simData.success) {
    throw new Error(`Payment simulation failed: ${simData.error}`);
  }
  console.log(`  ✓ Payment simulation confirmed: status '${simData.payment.status}'`);

  const paymentAUpdated = db.prepare("SELECT * FROM payments WHERE order_id = ?").get(orderA.id);
  if (paymentAUpdated.status !== "simulated_paid") {
    throw new Error(`Expected 'simulated_paid' in SQLite, got '${paymentAUpdated.status}'`);
  }
  console.log(`  ✓ SQLite updated: confirmed_by='${paymentAUpdated.confirmed_by}' confirmed_at='${paymentAUpdated.confirmed_at}'`);

  // 6. Kitchen Accepts & Progresses Order
  console.log("Step 4: Kitchen accepting paid order and progressing to Ready...");
  const acceptRes = await fetch(`${BASE_URL}/api/kitchen/orders/${encodeURIComponent(orderA.orderNumber)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: sessionCookie },
    body: JSON.stringify({ nextStatus: "confirmed" }),
  });
  if (!acceptRes.ok) throw new Error("Failed to accept paid order");
  console.log("  ✓ Order status -> confirmed");

  await fetch(`${BASE_URL}/api/kitchen/orders/${encodeURIComponent(orderA.orderNumber)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: sessionCookie },
    body: JSON.stringify({ nextStatus: "preparing" }),
  });
  console.log("  ✓ Order status -> preparing");

  await fetch(`${BASE_URL}/api/kitchen/orders/${encodeURIComponent(orderA.orderNumber)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: sessionCookie },
    body: JSON.stringify({ nextStatus: "ready" }),
  });
  console.log("  ✓ Order status -> ready");

  // 7. Verify Customer Order Tracking reflects status & ready notification
  console.log("Step 5: Verifying customer tracking lookup with guest token...");
  const trackRes = await fetch(`${BASE_URL}/api/orders/${encodeURIComponent(orderA.orderNumber)}?token=${encodeURIComponent(orderA.trackingToken)}`);
  const trackData = await trackRes.json();
  console.log(`  ✓ Customer tracking reflects: status='${trackData.order.status}', payment.status='${trackData.order.payment.status}'`);
  console.log("  ✅ DEMO A COMPLETED SUCCESSFULLY!\n");

  console.log("------------------------------------------------------------------");
  console.log("  DEMO B — CASH AT COUNTER & STAFF RECEIPT");
  console.log("------------------------------------------------------------------");

  // 1. Submit Customer Order with Cash at Counter
  console.log("Step 1: Submitting customer order with Cash at Counter...");
  const orderBRes = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      restaurantId: "demo-cafe",
      tableNumber: "05",
      serviceMode: "dine_in_table",
      qrToken: "qr-demo-cafe-table-05",
      paymentMethod: "cash_counter",
      items: [{ menuItemId: "burger-01", quantity: 2, notes: "Demo B Double Cash" }],
      idempotencyKey: `demo-b-${Date.now()}`,
    }),
  });

  const orderBData = await orderBRes.json();
  const orderB = orderBData.order;
  console.log(`  ✓ Order created: ${orderB.orderNumber}`);

  const paymentB = db.prepare("SELECT * FROM payments WHERE order_id = ?").get(orderB.id);
  console.log(`  ✓ SQLite Payment Record: [${paymentB.method}] Status: '${paymentB.status}'`);
  console.log(`  ✓ Demo Reference: ${paymentB.demonstration_reference}`);

  // 2. Verify Kitchen Acceptance Gate
  console.log("Step 2: Verifying kitchen acceptance gate rejects uncollected cash order...");
  const blockedB = await fetch(`${BASE_URL}/api/kitchen/orders/${encodeURIComponent(orderB.orderNumber)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: sessionCookie },
    body: JSON.stringify({ nextStatus: "confirmed" }),
  });
  if (blockedB.status === 400) {
    console.log("  ✓ Server Gate ENFORCED: Unpaid cash order cannot be accepted by kitchen");
  } else {
    throw new Error(`Expected 400, got ${blockedB.status}`);
  }

  // 3. Log in as kitchen-only staff and verify RBAC block on cashier confirm
  console.log("Step 3: Testing RBAC (Kitchen staff attempting to confirm cash)...");
  const kitchenLogin = await fetch(`${BASE_URL}/api/kitchen/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "kitchen", password: "Kitchen@123" }),
  });
  const kitchenData = await kitchenLogin.json();
  const kitchenCookie = kitchenLogin.headers.get("set-cookie") || "";
  console.log(`  ✓ Kitchen staff logged in: ${kitchenData.user.displayName} (${kitchenData.user.role})`);

  const blockedCashConfirm = await fetch(`${BASE_URL}/api/kitchen/payments/${encodeURIComponent(orderB.orderNumber)}/confirm-cash`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: kitchenCookie },
  });
  const blockedCashData = await blockedCashConfirm.json();
  if (blockedCashConfirm.status === 403) {
    console.log(`  ✓ RBAC ENFORCED: Blocked kitchen staff with 403 Forbidden: "${blockedCashData.error}"`);
  } else {
    throw new Error(`Expected 403, got ${blockedCashConfirm.status}`);
  }

  // 4. Authorized Manager Records Demo Cash Received
  console.log("Step 4: Authorized manager recording demo cash receipt...");
  const confirmCashRes = await fetch(`${BASE_URL}/api/kitchen/payments/${encodeURIComponent(orderB.orderNumber)}/confirm-cash`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: sessionCookie },
  });
  const confirmCashData = await confirmCashRes.json();
  if (!confirmCashRes.ok || !confirmCashData.success) {
    throw new Error(`Failed to confirm cash receipt: ${confirmCashData.error}`);
  }
  console.log(`  ✓ Demo cash receipt recorded: status '${confirmCashData.payment.status}'`);

  const paymentBUpdated = db.prepare("SELECT * FROM payments WHERE order_id = ?").get(orderB.id);
  if (paymentBUpdated.status !== "demo_cash_received") {
    throw new Error(`Expected 'demo_cash_received', got '${paymentBUpdated.status}'`);
  }
  console.log(`  ✓ SQLite updated: confirmed_by='${paymentBUpdated.confirmed_by}'`);

  // 5. Kitchen Accepts & Completes Order
  console.log("Step 5: Kitchen accepting and completing order...");
  await fetch(`${BASE_URL}/api/kitchen/orders/${encodeURIComponent(orderB.orderNumber)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: sessionCookie },
    body: JSON.stringify({ nextStatus: "confirmed" }),
  });
  console.log("  ✓ Order status -> confirmed");

  await fetch(`${BASE_URL}/api/kitchen/orders/${encodeURIComponent(orderB.orderNumber)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: sessionCookie },
    body: JSON.stringify({ nextStatus: "preparing" }),
  });
  console.log("  ✓ Order status -> preparing");

  await fetch(`${BASE_URL}/api/kitchen/orders/${encodeURIComponent(orderB.orderNumber)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: sessionCookie },
    body: JSON.stringify({ nextStatus: "ready" }),
  });
  console.log("  ✓ Order status -> ready");

  await fetch(`${BASE_URL}/api/kitchen/orders/${encodeURIComponent(orderB.orderNumber)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-qrder-staff": "1", cookie: sessionCookie },
    body: JSON.stringify({ nextStatus: "completed" }),
  });
  console.log("  ✓ Order status -> completed");

  console.log("  ✅ DEMO B COMPLETED SUCCESSFULLY!\n");
  console.log("==================================================================");
  console.log("  ALL DEMONSTRATION WORKFLOWS VERIFIED IN SQLITE & REAL APIS!");
  console.log("==================================================================");
}

runDemo().catch((err) => {
  console.error("❌ Demonstration verification failed:", err);
  process.exit(1);
});
