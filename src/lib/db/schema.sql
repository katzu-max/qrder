-- ==============================================================================
-- QRDER System Database Schema (SQLite)
-- Milestone 2: Persistent Storage & Real Order Submission
-- All monetary amounts stored as INTEGER in Philippine Centavos (100 centavos = ₱1.00)
-- ==============================================================================

PRAGMA foreign_keys = ON;

-- 1. Restaurants
CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT,
  description TEXT,
  location TEXT,
  currency TEXT NOT NULL DEFAULT '₱',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 2. Restaurant Tables
CREATE TABLE IF NOT EXISTS restaurant_tables (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  qr_code_token TEXT UNIQUE NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE(restaurant_id, table_number)
);

-- 3. Menu Categories
CREATE TABLE IF NOT EXISTS menu_categories (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon_name TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE(restaurant_id, id)
);

-- 4. Menu Items
CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES menu_categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price_centavos INTEGER NOT NULL CHECK (price_centavos >= 0),
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
  badge TEXT,
  icon_type TEXT NOT NULL CHECK (icon_type IN ('burger', 'chicken', 'rice', 'fries', 'drink', 'dessert')),
  image_path TEXT,
  prep_time_minutes INTEGER DEFAULT 5 CHECK (prep_time_minutes >= 0),
  tags TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 5. Orders
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT UNIQUE NOT NULL,
  tracking_token TEXT UNIQUE NOT NULL,
  idempotency_key TEXT UNIQUE,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE RESTRICT,
  table_id TEXT REFERENCES restaurant_tables(id) ON DELETE SET NULL,
  table_number TEXT,
  service_mode TEXT NOT NULL CHECK (service_mode IN ('dine_in_table', 'dine_in_pickup', 'takeout')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
  subtotal_centavos INTEGER NOT NULL CHECK (subtotal_centavos >= 0),
  service_fee_centavos INTEGER NOT NULL DEFAULT 0 CHECK (service_fee_centavos >= 0),
  total_centavos INTEGER NOT NULL CHECK (total_centavos >= 0),
  customer_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  CHECK ( (service_mode = 'takeout') OR (service_mode != 'takeout' AND table_number IS NOT NULL AND length(table_number) > 0) )
);

-- 6. Order Items
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
  item_name TEXT NOT NULL,
  unit_price_centavos INTEGER NOT NULL CHECK (unit_price_centavos >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  subtotal_centavos INTEGER NOT NULL CHECK (subtotal_centavos >= 0),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 7. Order Status History
CREATE TABLE IF NOT EXISTS order_status_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL CHECK (new_status IN ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
  changed_by TEXT NOT NULL DEFAULT 'customer',
  remarks TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 8. Staff Users (Milestone 3: Local Kitchen Authentication)
CREATE TABLE IF NOT EXISTS staff_users (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'kitchen' CHECK (role IN ('kitchen', 'manager', 'admin')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 9. Staff Sessions (Server-side Session Storage)
CREATE TABLE IF NOT EXISTS staff_sessions (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  ip_address TEXT,
  user_agent TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 10. Staff Login Attempts (Brute-Force Rate Limiting)
CREATE TABLE IF NOT EXISTS staff_login_attempts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  ip_address TEXT,
  attempted_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  success INTEGER NOT NULL CHECK (success IN (0, 1))
);

-- Indexes for high-performance order retrieval & kitchen filtering
CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON orders(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_tracking ON orders(tracking_token);
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_idempotency ON orders(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant ON menu_items(restaurant_id, is_available);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category_id);
CREATE INDEX IF NOT EXISTS idx_status_history_order ON order_status_history(order_id);
CREATE INDEX IF NOT EXISTS idx_staff_username ON staff_users(username);
CREATE INDEX IF NOT EXISTS idx_staff_sessions_expires ON staff_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_staff_login_attempts ON staff_login_attempts(username, attempted_at);

-- 11. Payments (Milestone 5: Simulated Payment Records)
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('cash_counter', 'gcash_demo', 'maya_demo')),
  status TEXT NOT NULL DEFAULT 'awaiting_counter' CHECK (
    status IN (
      'awaiting_counter',
      'awaiting_demo_payment',
      'simulated_paid',
      'demo_cash_received',
      'demo_failed',
      'demo_cancelled'
    )
  ),
  amount_centavos INTEGER NOT NULL CHECK (amount_centavos >= 0),
  demonstration_reference TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  confirmed_at TEXT,
  confirmed_by TEXT
);

-- 12. Payment Events (Audit Log)
CREATE TABLE IF NOT EXISTS payment_events (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  actor TEXT NOT NULL,
  remarks TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_demo_ref ON payments(demonstration_reference);
CREATE INDEX IF NOT EXISTS idx_payment_events_payment ON payment_events(payment_id);

