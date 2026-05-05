# Database Schema — Cloudflare D1 (SQLite)

> **Cập nhật theo quyết định:**
> - `product` = 1 dòng / 1 model xe (gộp số lượng) → **không có** `license_plate`. Khi có người đặt, `available_qty` bị **hold** (giảm); khi huỷ/trả/quá hạn-không-nhận thì cộng lại.
> - `rental_type` chỉ còn **HOURLY** và **DAILY**.
> - **Không** lưu admin/staff trong DB → bỏ bảng `admin_user`. Tài khoản cấu hình trong `.env` (xem `ENV.md`).
> - **Không** upload ảnh qua backend. CCCD/xe lưu URL do client gửi.
> - **Không** có `audit_log`.
> - **Không** unique CCCD. Tìm kiếm khách hàng/đơn **theo SĐT**.
> - Hỗ trợ **đa tiền tệ**: mỗi `product` có `currency` (`VND` mặc định, có thể `USD`); `order` snapshot lại `currency` lúc tạo, mọi số tiền trong cùng 1 đơn phải cùng currency.
> - `order_code` **tăng đều** (không reset hằng ngày): `ORD-000001`, `ORD-000002`, ...
> - **Đề xuất chưa xác nhận** (tôi mặc định BẬT, vui lòng confirm):
>   - Giữ bảng `payment` riêng (nhiều giao dịch / 1 đơn: cọc, trả nốt, phụ phí, hoàn).
>   - Soft delete cho `product` và `order` (giữ lịch sử). `location`, `rental_status`, `rental_type` không soft delete (master data).

## Tổng quan bảng

| Bảng | Vai trò |
|---|---|
| `location` | Điểm cho thuê |
| `rental_status` | Danh mục trạng thái đơn |
| `rental_type` | Loại thuê (HOURLY, DAILY) |
| `product` | Model xe + số lượng + số xe đang rảnh |
| `order` | Đơn thuê |
| `payment` | Lịch sử thanh toán của 1 đơn |
| `order_code_seq` | Bộ đếm `order_code` tăng đều (1 dòng duy nhất) |

## Quy ước chung

- `id`: `INTEGER PRIMARY KEY AUTOINCREMENT`.
- Tiền: `INTEGER` đơn vị **đơn vị nhỏ nhất của currency**:
  - VND: nguyên đồng (1 = 1 ₫)
  - USD: cent (100 = 1 USD)
  → tránh sai số float, vẫn đủ chính xác cho cả 2 currency.
- `currency`: `TEXT NOT NULL DEFAULT 'VND'`, chỉ chấp nhận `'VND' | 'USD'`.
- Thời gian: `TEXT` ISO-8601 UTC.
- `created_at`, `updated_at`: `TEXT NOT NULL DEFAULT (datetime('now'))`.
- Soft delete: `deleted_at TEXT NULL` (ở các bảng có bật).

---

## 1. `location`

```sql
CREATE TABLE location (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  address     TEXT    NOT NULL,                     -- gốc: location → đổi tên cho khỏi trùng tên bảng
  phone       TEXT    NOT NULL,
  is_active   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
```

## 2. `rental_status`

```sql
CREATE TABLE rental_status (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  status      TEXT    NOT NULL UNIQUE,              -- BOOKED, RENTING, RETURNED, CANCELLED, OVERDUE
  label       TEXT    NOT NULL,
  backup_1    TEXT,
  backup_2    TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
```

Seed:
| id | status | label |
|---|---|---|
| 1 | BOOKED | Đã đặt |
| 2 | RENTING | Đang thuê |
| 3 | RETURNED | Đã trả |
| 4 | CANCELLED | Đã huỷ |
| 5 | OVERDUE | Quá hạn |

## 3. `rental_type`

```sql
CREATE TABLE rental_type (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL UNIQUE,              -- HOURLY | DAILY
  label       TEXT    NOT NULL,
  unit_hours  INTEGER NOT NULL,                     -- 1 | 24
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
```

Seed:
| id | name | label | unit_hours |
|---|---|---|---|
| 1 | HOURLY | Theo giờ | 1 |
| 2 | DAILY | Theo ngày | 24 |

## 4. `product` (model xe — gộp số lượng)

```sql
CREATE TABLE product (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT    NOT NULL,                 -- vd "Honda Vision 2024"
  image           TEXT,                             -- URL ảnh (do client cung cấp)
  category        TEXT,                             -- gốc "generic": xe số / xe ga / xe côn / ô tô
  description     TEXT,                             -- gốc "desc"
  price           INTEGER NOT NULL,                 -- giá tham chiếu (đơn vị nhỏ nhất của currency)
  currency        TEXT    NOT NULL DEFAULT 'VND' CHECK (currency IN ('VND','USD')),
  quantity        INTEGER NOT NULL DEFAULT 1,       -- tổng số chiếc của model
  available_qty   INTEGER NOT NULL DEFAULT 1,       -- số chiếc còn rảnh (= quantity - đang BOOKED/RENTING)
  location_id     INTEGER REFERENCES location(id),  -- xe để ở chi nhánh nào (nullable nếu nhiều chi nhánh)
  is_active       INTEGER NOT NULL DEFAULT 1,
  backup_1        TEXT,
  backup_2        TEXT,
  backup_3        TEXT,
  backup_4        TEXT,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
,
  deleted_at      TEXT
);

CREATE INDEX idx_product_location ON product(location_id);
CREATE INDEX idx_product_active   ON product(is_active, deleted_at);
```

### Quy tắc HOLD số lượng (cực quan trọng)

- Khi tạo `order` mới (status `BOOKED` hoặc `RENTING`): `UPDATE product SET available_qty = available_qty - 1 WHERE id = ? AND available_qty > 0`.
  - Nếu `affectedRows = 0` → throw `409 PRODUCT_NOT_AVAILABLE`.
- Khi đơn chuyển `CANCELLED` hoặc `RETURNED`: `UPDATE product SET available_qty = available_qty + 1`.
- Khi xoá đơn (soft delete) ở trạng thái còn đang giữ xe (BOOKED/RENTING): cộng lại.
- Khi đổi `product` của đơn: cộng lại cho product cũ, trừ cho product mới.

Service phải đảm bảo các thao tác này nằm trong **một batch SQL gửi tới D1** để có tính nguyên tử (D1 hỗ trợ multi-statement qua endpoint `/query` với mảng SQL).

## 5. `order` — tâm điểm + bổ sung

```sql
CREATE TABLE "order" (
  id                       INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code               TEXT    NOT NULL UNIQUE, -- ORD-000001 (tăng đều)

  -- ====== Khách thuê (gốc + bổ sung) ======
  customer_name            TEXT    NOT NULL,        -- gốc: name
  phone                    TEXT    NOT NULL,        -- KHOÁ TÌM KIẾM CHÍNH
  email                    TEXT,
  cccd                     TEXT    NOT NULL,        -- không unique
  customer_address         TEXT,                    -- BỔ SUNG
  cccd_image_front         TEXT,                    -- BỔ SUNG: URL (client gửi sẵn)
  cccd_image_back          TEXT,                    -- BỔ SUNG: URL
  driver_license_no        TEXT,                    -- BỔ SUNG
  driver_license_image     TEXT,                    -- BỔ SUNG: URL

  -- ====== Liên kết (gốc) ======
  product_id               INTEGER NOT NULL REFERENCES product(id),
  location_id              INTEGER NOT NULL REFERENCES location(id),
  rental_status_id         INTEGER NOT NULL REFERENCES rental_status(id),
  rental_type_id           INTEGER NOT NULL REFERENCES rental_type(id),

  -- ====== Thời gian ======
  pickup_at                TEXT    NOT NULL,        -- = date_receipt + time_of_receipt (gốc, gộp lại ISO-8601)
  return_at                TEXT    NOT NULL,        -- = date_payment + payment_time (dự kiến trả)
  actual_return_at         TEXT,                    -- BỔ SUNG: thực tế trả
  rental_units             INTEGER NOT NULL,        -- BỔ SUNG: số giờ (HOURLY) hoặc ngày (DAILY)

  -- ====== Tài chính (BỔ SUNG) ======
  currency                 TEXT    NOT NULL DEFAULT 'VND' CHECK (currency IN ('VND','USD')),
  unit_price               INTEGER NOT NULL,        -- snapshot tại thời điểm đặt
  subtotal_amount          INTEGER NOT NULL,        -- = unit_price * rental_units
  discount_amount          INTEGER NOT NULL DEFAULT 0,
  extra_fee_amount         INTEGER NOT NULL DEFAULT 0,
  extra_fee_note           TEXT,
  deposit_amount           INTEGER NOT NULL DEFAULT 0,
  total_amount             INTEGER NOT NULL,        -- = subtotal - discount + extra_fee
  paid_amount              INTEGER NOT NULL DEFAULT 0,
  payment_status           TEXT    NOT NULL DEFAULT 'UNPAID' CHECK (payment_status IN ('UNPAID','PARTIAL','PAID','REFUNDED')),
  payment_method           TEXT,                    -- CASH | BANK_TRANSFER | MOMO | VNPAY | CARD

  -- ====== Tình trạng xe (BỔ SUNG) ======
  odometer_pickup          INTEGER,
  odometer_return          INTEGER,
  fuel_level_pickup        INTEGER,                 -- 0–100 %
  fuel_level_return        INTEGER,
  vehicle_condition_pickup TEXT,
  vehicle_condition_return TEXT,
  pickup_image_urls        TEXT,                    -- JSON array URL (client gửi)
  return_image_urls        TEXT,                    -- JSON array URL

  -- ====== Khác ======
  note                     TEXT,                    -- gốc
  created_by               TEXT,                    -- BỔ SUNG: username từ JWT (admin/staff trong .env)
  backup_1                 TEXT,
  backup_2                 TEXT,
  backup_3                 TEXT,
  backup_4                 TEXT,
  created_at               TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at               TEXT    NOT NULL DEFAULT (datetime('now')),
  deleted_at               TEXT
);

-- Tìm kiếm/lọc CHỦ YẾU theo phone:
CREATE INDEX idx_order_phone       ON "order"(phone);
CREATE INDEX idx_order_status      ON "order"(rental_status_id);
CREATE INDEX idx_order_payment     ON "order"(payment_status);
CREATE INDEX idx_order_product     ON "order"(product_id);
CREATE INDEX idx_order_location    ON "order"(location_id);
CREATE INDEX idx_order_pickup_at   ON "order"(pickup_at);
CREATE INDEX idx_order_code        ON "order"(order_code);
```

> `order` là từ khoá SQL → bọc `"..."`.

### Tóm tắt trường BỔ SUNG trong `order`

| Nhóm | Trường mới | Lý do |
|---|---|---|
| Khách | `customer_address`, `cccd_image_front/back`, `driver_license_no/image` | Hồ sơ pháp lý, đối chiếu khi tranh chấp |
| Thời gian | `actual_return_at`, `rental_units` | Phân biệt dự kiến/thực tế; cơ sở tính tiền |
| Tiền | `currency`, `unit_price`, `subtotal/discount/extra_fee/deposit/total/paid_amount`, `payment_status`, `payment_method` | Hỗ trợ đa tiền tệ + cọc + đối soát đầy đủ |
| Tình trạng xe | `odometer_*`, `fuel_level_*`, `vehicle_condition_*`, `pickup/return_image_urls` | Bằng chứng tình trạng → tính phụ phí |
| Khác | `order_code`, `created_by` | Mã hiển thị; biết ai lập đơn |

## 6. `payment` *(đề xuất GIỮ — vui lòng confirm)*

```sql
CREATE TABLE payment (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id        INTEGER NOT NULL REFERENCES "order"(id) ON DELETE CASCADE,
  amount          INTEGER NOT NULL,                     -- dương = thu, âm = hoàn (cùng currency với order)
  currency        TEXT    NOT NULL DEFAULT 'VND' CHECK (currency IN ('VND','USD')),
  method          TEXT    NOT NULL,                     -- CASH | BANK_TRANSFER | MOMO | VNPAY | CARD
  kind            TEXT    NOT NULL CHECK (kind IN ('DEPOSIT','PAYMENT','EXTRA_FEE','REFUND')),
  reference_no    TEXT,                                 -- mã giao dịch ngân hàng/ví
  paid_at         TEXT    NOT NULL DEFAULT (datetime('now')),
  note            TEXT,
  created_by      TEXT,                                 -- username từ JWT
  created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_payment_order ON payment(order_id);
```

Sau mỗi insert/delete `payment`, service tính lại `order.paid_amount` và `order.payment_status`:
- `paid_amount = SUM(amount)`
- `payment_status`:
  - `>= total_amount` → `PAID`
  - `> 0` → `PARTIAL`
  - `= 0` → `UNPAID`
  - âm tổng → `REFUNDED`

> Nếu bạn quyết định **không** dùng bảng `payment` riêng: bỏ bảng này, `paid_amount` cập nhật thủ công qua endpoint update order.

## 7. `order_code_seq` — bộ đếm tăng đều

```sql
CREATE TABLE order_code_seq (
  id      INTEGER PRIMARY KEY CHECK (id = 1),
  next_no INTEGER NOT NULL DEFAULT 1
);
INSERT INTO order_code_seq (id, next_no) VALUES (1, 1);
```

Khi tạo đơn (trong cùng batch SQL):
```sql
UPDATE order_code_seq SET next_no = next_no + 1 WHERE id = 1;
SELECT next_no - 1 AS no FROM order_code_seq WHERE id = 1;
```
Format: `ORD-` + zero-pad 6 chữ số (`ORD-000001`). Vượt 999999 vẫn chạy (`ORD-1000000`).

---

## ERD (text)

```
location 1 ───< product
location 1 ───< order
product  1 ───< order        (giảm available_qty khi tạo)
rental_status 1 ───< order
rental_type   1 ───< order
order    1 ───< payment
order_code_seq (singleton, sinh order_code)
```

## Migration files

- `migrations/0001_init.sql` — toàn bộ `CREATE TABLE` + `CREATE INDEX` ở trên + insert `order_code_seq`.
- `migrations/0002_seed_master_data.sql` — seed `rental_status`, `rental_type`, ví dụ 1 `location`.

> **Không** seed admin user (đã chuyển sang `.env`).

Áp dụng:
```bash
wrangler d1 execute moto-rental --remote --file=migrations/0001_init.sql
wrangler d1 execute moto-rental --remote --file=migrations/0002_seed_master_data.sql
```

## Còn cần bạn xác nhận

1. ✅ Giữ bảng `payment` riêng? (mặc định: **GIỮ**)
2. ✅ Soft delete cho `product` + `order`? (mặc định: **BẬT**)
3. Hỗ trợ USD: bạn có muốn lưu thêm `exchange_rate_to_vnd` ở mỗi order không (để báo cáo doanh thu quy đổi sau này)? (mặc định: **không** — chỉ lưu currency, không quy đổi)
