-- 0001_init.sql — Khởi tạo schema cho hệ thống cho thuê xe
PRAGMA foreign_keys = ON;

-- ──────────── location ────────────
CREATE TABLE IF NOT EXISTS location (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  address     TEXT    NOT NULL,
  phone       TEXT    NOT NULL,
  is_active   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ──────────── rental_status ────────────
CREATE TABLE IF NOT EXISTS rental_status (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  status      TEXT    NOT NULL UNIQUE,
  label       TEXT    NOT NULL,
  backup_1    TEXT,
  backup_2    TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ──────────── rental_type ────────────
CREATE TABLE IF NOT EXISTS rental_type (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL UNIQUE,           -- HOURLY | DAILY
  label       TEXT    NOT NULL,
  unit_hours  INTEGER NOT NULL,                  -- 1 | 24
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ──────────── product ────────────
CREATE TABLE IF NOT EXISTS product (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT    NOT NULL,
  image           TEXT,
  category        TEXT,
  description     TEXT,
  price           INTEGER NOT NULL,
  currency        TEXT    NOT NULL DEFAULT 'VND' CHECK (currency IN ('VND','USD')),
  quantity        INTEGER NOT NULL DEFAULT 1,
  available_qty   INTEGER NOT NULL DEFAULT 1,
  location_id     INTEGER REFERENCES location(id),
  is_active       INTEGER NOT NULL DEFAULT 1,
  backup_1        TEXT,
  backup_2        TEXT,
  backup_3        TEXT,
  backup_4        TEXT,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  deleted_at      TEXT
);
CREATE INDEX IF NOT EXISTS idx_product_location ON product(location_id);
CREATE INDEX IF NOT EXISTS idx_product_active   ON product(is_active, deleted_at);

-- ──────────── order ────────────
CREATE TABLE IF NOT EXISTS "order" (
  id                       INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code               TEXT    NOT NULL UNIQUE,

  customer_name            TEXT    NOT NULL,
  phone                    TEXT    NOT NULL,
  email                    TEXT,
  cccd                     TEXT    NOT NULL,
  customer_address         TEXT,
  cccd_image_front         TEXT,
  cccd_image_back          TEXT,
  driver_license_no        TEXT,
  driver_license_image     TEXT,

  product_id               INTEGER NOT NULL REFERENCES product(id),
  location_id              INTEGER NOT NULL REFERENCES location(id),
  rental_status_id         INTEGER NOT NULL REFERENCES rental_status(id),
  rental_type_id           INTEGER NOT NULL REFERENCES rental_type(id),

  pickup_at                TEXT    NOT NULL,
  return_at                TEXT    NOT NULL,
  actual_return_at         TEXT,
  rental_units             INTEGER NOT NULL,

  currency                 TEXT    NOT NULL DEFAULT 'VND' CHECK (currency IN ('VND','USD')),
  unit_price               INTEGER NOT NULL,
  subtotal_amount          INTEGER NOT NULL,
  discount_amount          INTEGER NOT NULL DEFAULT 0,
  extra_fee_amount         INTEGER NOT NULL DEFAULT 0,
  extra_fee_note           TEXT,
  deposit_amount           INTEGER NOT NULL DEFAULT 0,
  total_amount             INTEGER NOT NULL,
  paid_amount              INTEGER NOT NULL DEFAULT 0,
  payment_status           TEXT    NOT NULL DEFAULT 'UNPAID' CHECK (payment_status IN ('UNPAID','PARTIAL','PAID','REFUNDED')),
  payment_method           TEXT,

  odometer_pickup          INTEGER,
  odometer_return          INTEGER,
  fuel_level_pickup        INTEGER,
  fuel_level_return        INTEGER,
  vehicle_condition_pickup TEXT,
  vehicle_condition_return TEXT,
  pickup_image_urls        TEXT,
  return_image_urls        TEXT,

  note                     TEXT,
  created_by               TEXT,
  backup_1                 TEXT,
  backup_2                 TEXT,
  backup_3                 TEXT,
  backup_4                 TEXT,
  created_at               TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at               TEXT    NOT NULL DEFAULT (datetime('now')),
  deleted_at               TEXT
);
CREATE INDEX IF NOT EXISTS idx_order_phone     ON "order"(phone);
CREATE INDEX IF NOT EXISTS idx_order_status    ON "order"(rental_status_id);
CREATE INDEX IF NOT EXISTS idx_order_payment   ON "order"(payment_status);
CREATE INDEX IF NOT EXISTS idx_order_product   ON "order"(product_id);
CREATE INDEX IF NOT EXISTS idx_order_location  ON "order"(location_id);
CREATE INDEX IF NOT EXISTS idx_order_pickup_at ON "order"(pickup_at);
CREATE INDEX IF NOT EXISTS idx_order_code      ON "order"(order_code);

-- ──────────── payment ────────────
CREATE TABLE IF NOT EXISTS payment (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id        INTEGER NOT NULL REFERENCES "order"(id) ON DELETE CASCADE,
  amount          INTEGER NOT NULL,
  currency        TEXT    NOT NULL DEFAULT 'VND' CHECK (currency IN ('VND','USD')),
  method          TEXT    NOT NULL,
  kind            TEXT    NOT NULL CHECK (kind IN ('DEPOSIT','PAYMENT','EXTRA_FEE','REFUND')),
  reference_no    TEXT,
  paid_at         TEXT    NOT NULL DEFAULT (datetime('now')),
  note            TEXT,
  created_by      TEXT,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_payment_order ON payment(order_id);
