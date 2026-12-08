import test from "node:test";
import assert from "node:assert/strict";

// Mock menu items matching src/data/menu.ts
const MOCK_ITEMS = [
  {
    id: "burger-01",
    name: "Double Big QRDER Burger",
    price: 185.0,
    category: "burgers",
    isAvailable: true,
  },
  {
    id: "chicken-01",
    name: "1-pc Crispy Chicken w/ Garlic Rice",
    price: 99.0,
    category: "chicken",
    isAvailable: true,
  },
  {
    id: "side-06",
    name: "Creamy Mashed Potato Cup",
    price: 40.0,
    category: "sides",
    isAvailable: false, // out of stock
  },
];

// Pure Cart Engine simulation identical to CartContext logic
function createCartEngine() {
  let items = [];
  let orderMode = "dine_in_table";

  return {
    getItems: () => [...items],
    getOrderMode: () => orderMode,
    setOrderMode: (mode) => {
      orderMode = mode;
    },
    addItem: (menuItem, quantity = 1) => {
      if (!menuItem.isAvailable) return false;
      const index = items.findIndex((i) => i.menuItem.id === menuItem.id);
      if (index > -1) {
        items[index].quantity += quantity;
      } else {
        items.push({ menuItem, quantity });
      }
      return true;
    },
    updateQuantity: (itemId, quantity) => {
      if (quantity <= 0) {
        items = items.filter((i) => i.menuItem.id !== itemId);
      } else {
        items = items.map((i) =>
          i.menuItem.id === itemId ? { ...i, quantity } : i
        );
      }
    },
    removeItem: (itemId) => {
      items = items.filter((i) => i.menuItem.id !== itemId);
    },
    clearCart: () => {
      items = [];
    },
    getTotalItems: () => items.reduce((sum, i) => sum + i.quantity, 0),
    getSubtotal: () =>
      items.reduce((sum, i) => sum + i.quantity * i.menuItem.price, 0),
  };
}

test("Cart starts empty with 0 items and ₱0.00 subtotal", () => {
  const cart = createCartEngine();
  assert.equal(cart.getItems().length, 0);
  assert.equal(cart.getTotalItems(), 0);
  assert.equal(cart.getSubtotal(), 0);
});

test("Adding an item adds it to cart with correct quantity and subtotal", () => {
  const cart = createCartEngine();
  const added = cart.addItem(MOCK_ITEMS[0], 1); // ₱185
  assert.equal(added, true);
  assert.equal(cart.getItems().length, 1);
  assert.equal(cart.getTotalItems(), 1);
  assert.equal(cart.getSubtotal(), 185.0);
});

test("Adding the same item again increments quantity without creating duplicate rows", () => {
  const cart = createCartEngine();
  cart.addItem(MOCK_ITEMS[0], 1);
  cart.addItem(MOCK_ITEMS[0], 2);
  assert.equal(cart.getItems().length, 1);
  assert.equal(cart.getTotalItems(), 3);
  assert.equal(cart.getSubtotal(), 3 * 185.0); // ₱555.00
});

test("Unavailable / sold-out item cannot be added to cart", () => {
  const cart = createCartEngine();
  const added = cart.addItem(MOCK_ITEMS[2], 1); // isAvailable = false
  assert.equal(added, false);
  assert.equal(cart.getItems().length, 0);
  assert.equal(cart.getTotalItems(), 0);
  assert.equal(cart.getSubtotal(), 0);
});

test("Multi-item cart correctly calculates mixed totals", () => {
  const cart = createCartEngine();
  cart.addItem(MOCK_ITEMS[0], 2); // 2 * 185 = 370
  cart.addItem(MOCK_ITEMS[1], 3); // 3 * 99 = 297
  assert.equal(cart.getItems().length, 2);
  assert.equal(cart.getTotalItems(), 5);
  assert.equal(cart.getSubtotal(), 667.0);
});

test("Decreasing quantity adjusts item total and overall subtotal", () => {
  const cart = createCartEngine();
  cart.addItem(MOCK_ITEMS[0], 3); // 3 * 185 = 555
  cart.updateQuantity(MOCK_ITEMS[0].id, 1);
  assert.equal(cart.getTotalItems(), 1);
  assert.equal(cart.getSubtotal(), 185.0);
});

test("Decreasing item quantity to 0 removes the item from the cart", () => {
  const cart = createCartEngine();
  cart.addItem(MOCK_ITEMS[0], 1);
  cart.updateQuantity(MOCK_ITEMS[0].id, 0);
  assert.equal(cart.getItems().length, 0);
  assert.equal(cart.getTotalItems(), 0);
  assert.equal(cart.getSubtotal(), 0);
});

test("Removing an item removes it cleanly from cart", () => {
  const cart = createCartEngine();
  cart.addItem(MOCK_ITEMS[0], 1);
  cart.addItem(MOCK_ITEMS[1], 1);
  cart.removeItem(MOCK_ITEMS[0].id);
  assert.equal(cart.getItems().length, 1);
  assert.equal(cart.getItems()[0].menuItem.id, "chicken-01");
  assert.equal(cart.getSubtotal(), 99.0);
});

test("Order mode transitions correctly between table delivery, self-pickup, and takeout", () => {
  const cart = createCartEngine();
  assert.equal(cart.getOrderMode(), "dine_in_table");

  cart.setOrderMode("dine_in_pickup");
  assert.equal(cart.getOrderMode(), "dine_in_pickup");

  cart.setOrderMode("takeout");
  assert.equal(cart.getOrderMode(), "takeout");
});
