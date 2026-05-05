# API Specification — v1

Base URL: `https://<host>/api/v1`

> **Cập nhật theo quyết định:**
> - Vai trò: **ADMIN** + **STAFF**, đọc từ `.env`. STAFF không gọi được DELETE và không sửa được master data (location/rental_status/rental_type).
> - Tìm kiếm/lọc khách hàng & đơn → **theo SĐT** (không theo CCCD).
> - Khi có người đặt → backend tự **HOLD** `available_qty` của product.
> - Mã đơn `orderCode` **tăng đều**: `ORD-000001`, `ORD-000002`, ...
> - **Không có** endpoint upload. CCCD/ảnh xe → client gửi sẵn URL.
> - **Không** có audit log.
> - Hỗ trợ `currency` `VND` | `USD` ở mỗi product/order/payment.

Format response:
```json
{ "success": true, "data": ..., "meta": ... }
{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }
```

Header:
- `Content-Type: application/json`
- `Authorization: Bearer <jwt>` (cho endpoint cần auth)

## Mục lục

- [Auth](#auth)
- [Location](#location)
- [Rental Status](#rental-status)
- [Rental Type](#rental-type)
- [Product (xe)](#product)
- [Customer (tra cứu theo SĐT)](#customer)
- [Order](#order)
- [Payment](#payment)
- [Mã lỗi](#mã-lỗi)

Quy ước:
- 🌐 = công khai
- 🔒 = cần JWT (ADMIN hoặc STAFF)
- 🛡️ = chỉ ADMIN

---

## Auth

### POST `/auth/login` 🌐
Body: `{ "username": "admin", "password": "..." }`
Response 200:
```json
{ "success": true, "data": {
  "token": "eyJ...",
  "user": { "username": "admin", "fullName": "Admin", "role": "ADMIN" }
}}
```
Lỗi: `401 UNAUTHORIZED`.

### GET `/auth/me` 🔒
Trả thông tin user trong JWT.

---

## Location

### GET `/locations` 🌐
Query: `?page=1&limit=20&q=<search>&active=1`

### GET `/locations/:id` 🌐
### POST `/locations` 🛡️
### PUT `/locations/:id` 🛡️
### DELETE `/locations/:id` 🛡️

Body POST/PUT:
```json
{ "name":"CN Cầu Giấy", "address":"...", "phone":"...", "isActive":true }
```

---

## Rental Status

### GET `/rental-statuses` 🌐
### POST/PUT/DELETE `/rental-statuses[/:id]` 🛡️
Body: `{ "status":"BOOKED", "label":"Đã đặt", "backup1":null, "backup2":null }`

---

## Rental Type

### GET `/rental-types` 🌐
### POST/PUT/DELETE `/rental-types[/:id]` 🛡️
Body: `{ "name":"DAILY", "label":"Theo ngày", "unitHours":24 }` (chỉ chấp nhận `HOURLY`/`DAILY`)

---

## Product

### GET `/products` 🌐
Query: `page`, `limit`, `q` (theo `name`), `locationId`, `category`, `available=1` (chỉ trả `availableQty>0`), `priceMin`, `priceMax`, `currency=VND`.

Response 200:
```json
{ "success": true, "data": [{
  "id": 1, "name": "Honda Vision 2024", "image": "https://...",
  "category": "Xe ga", "description": "...",
  "price": 150000, "currency": "VND",
  "quantity": 10, "availableQty": 7,
  "locationId": 2, "isActive": true,
  "createdAt": "2026-05-01T10:00:00Z"
}], "meta": { "page":1, "limit":20, "total":50 } }
```

### GET `/products/:id` 🌐
### POST `/products` 🔒
### PUT `/products/:id` 🔒
### DELETE `/products/:id` 🛡️ — soft delete; chặn nếu còn order BOOKED/RENTING

Body POST/PUT:
```json
{
  "name": "Honda Vision 2024",
  "image": "https://...",
  "category": "Xe ga",
  "description": "Xe mới, đời 2024",
  "price": 150000,
  "currency": "VND",
  "quantity": 10,
  "locationId": 2,
  "isActive": true
}
```
- Khi `quantity` tăng → `availableQty` tự cộng thêm phần tăng.
- Khi `quantity` giảm < số đang được hold → reject `409 CONFLICT`.

---

## Customer

Không có bảng customer. Tra cứu theo SĐT trên bảng `order`.

### GET `/customers/by-phone/:phone` 🔒
Trả thông tin khách dựa trên đơn gần nhất + tổng số đơn.
```json
{ "success": true, "data": {
  "phone": "0901234567",
  "lastCustomerInfo": {
    "name": "Nguyễn Văn A", "email": "...", "cccd": "...",
    "address": "...", "driverLicenseNo": "..."
  },
  "totalOrders": 5,
  "lastOrderAt": "2026-05-01T..."
}}
```

### GET `/customers/by-phone/:phone/orders` 🔒
Danh sách đơn của 1 SĐT (paginate).

---

## Order

### GET `/orders` 🔒
Query:
- `page`, `limit`
- `q` — search **chính theo phone**, fallback theo `orderCode` / `customerName`
- `phone` — lọc chính xác SĐT
- `statusId`, `paymentStatus`
- `locationId`, `productId`
- `pickupFrom`, `pickupTo`
- `currency`
- `sort` — default `-created_at`

Response item: rút gọn (id, orderCode, customer name+phone, productId+name, status, money tóm tắt, schedule).

### GET `/orders/:id` 🔒
Trả full object (xem mẫu cuối mục).

### POST `/orders` 🔒
Tạo đơn mới — **HOLD xe**, sinh `orderCode`, ghi snapshot giá.

Body:
```json
{
  "customer": {
    "name": "Nguyễn Văn A",
    "phone": "0901234567",
    "email": "a@x.vn",
    "cccd": "012345678901",
    "address": "Hà Nội",
    "cccdImageFront": "https://...",
    "cccdImageBack": "https://...",
    "driverLicenseNo": "B1-...",
    "driverLicenseImage": "https://..."
  },
  "productId": 1,
  "locationId": 2,
  "rentalTypeId": 2,
  "rentalStatusId": 1,
  "pickupAt": "2026-05-05T08:00:00Z",
  "returnAt": "2026-05-08T08:00:00Z",
  "rentalUnits": 3,
  "currency": "VND",
  "unitPrice": 150000,
  "discountAmount": 0,
  "depositAmount": 200000,
  "paymentMethod": "CASH",
  "vehicleCheck": {
    "odometerPickup": 12450,
    "fuelLevelPickup": 80,
    "vehicleConditionPickup": "Trầy nhẹ yếm phải",
    "pickupImageUrls": ["https://...", "https://..."]
  },
  "note": ""
}
```

Server xử lý (1 batch SQL atomic):
1. Validate `currency` thuộc `ALLOWED_CURRENCIES`; nếu thiếu → dùng `DEFAULT_CURRENCY`.
2. Lấy tiếp `next_no` từ `order_code_seq` → format `ORD-000123`.
3. `UPDATE product SET available_qty = available_qty - 1 WHERE id = ? AND available_qty > 0` — nếu `affectedRows = 0` → `409 PRODUCT_NOT_AVAILABLE`.
4. Tính `subtotal = unitPrice * rentalUnits`, `total = subtotal - discount + extraFee`.
5. Insert `order`.
6. Nếu `depositAmount > 0` → insert `payment` kind=`DEPOSIT`, recompute `paid_amount`/`payment_status`.

Response 201: full order object.

### PUT `/orders/:id` 🔒
Cập nhật thông tin chung (note, customer info, vehicleCheck pickup, discount, extra_fee...). **Không** đổi `productId` qua endpoint này (dùng action riêng dưới đây). **Không** đổi `rentalStatusId` trực tiếp — dùng action.

### POST `/orders/:id/check-out` 🔒 (giao xe)
Chuyển `BOOKED → RENTING`. Body: `{ odometerPickup, fuelLevelPickup, vehicleConditionPickup, pickupImageUrls }`.

### POST `/orders/:id/check-in` 🔒 (nhận lại xe)
Chuyển `RENTING → RETURNED`. Cộng lại `available_qty`.
```json
{
  "actualReturnAt": "2026-05-08T10:00:00Z",
  "odometerReturn": 12620,
  "fuelLevelReturn": 60,
  "vehicleConditionReturn": "Bình thường",
  "returnImageUrls": ["https://..."],
  "extraFeeAmount": 50000,
  "extraFeeNote": "Trả trễ 2h, thiếu xăng"
}
```

### POST `/orders/:id/cancel` 🔒
Body: `{ "reason": "Khách báo huỷ" }`. Chuyển `CANCELLED`, cộng lại `available_qty`. Nếu đã có cọc → tự tạo `payment` kind=`REFUND` (amount âm).

### POST `/orders/:id/change-product` 🛡️
Đổi xe. Body: `{ "productId": 5 }`. Server: cộng product cũ, trừ product mới (atomic). Snapshot lại `unitPrice`/`currency` nếu khác.

### DELETE `/orders/:id` 🛡️
Soft delete. Chặn nếu `RENTING`. Nếu `BOOKED` → cộng lại `available_qty`.

### Mẫu full order
```json
{
  "id": 10,
  "orderCode": "ORD-000010",
  "customer": {
    "name": "Nguyễn Văn A", "phone": "0901234567", "email": "a@x.vn",
    "cccd": "012345...", "address": "...",
    "cccdImageFront": "https://...", "cccdImageBack": "https://...",
    "driverLicenseNo": "...", "driverLicenseImage": "https://..."
  },
  "product":  { "id": 1, "name": "Honda Vision 2024" },
  "location": { "id": 2, "name": "..." },
  "status":     { "id": 2, "code": "RENTING", "label": "Đang thuê" },
  "rentalType": { "id": 2, "name": "DAILY",   "unitHours": 24 },
  "schedule": {
    "pickupAt": "2026-05-05T08:00:00Z",
    "returnAt":  "2026-05-08T08:00:00Z",
    "actualReturnAt": null,
    "rentalUnits": 3
  },
  "money": {
    "currency": "VND",
    "unitPrice": 150000, "subtotalAmount": 450000,
    "discountAmount": 0, "extraFeeAmount": 0, "extraFeeNote": null,
    "depositAmount": 200000, "totalAmount": 450000,
    "paidAmount": 200000, "paymentStatus": "PARTIAL", "paymentMethod": "CASH"
  },
  "vehicleCheck": {
    "odometerPickup": 12450, "odometerReturn": null,
    "fuelLevelPickup": 80,   "fuelLevelReturn": null,
    "vehicleConditionPickup": "Trầy nhẹ yếm phải",
    "vehicleConditionReturn": null,
    "pickupImageUrls": ["https://..."],
    "returnImageUrls": []
  },
  "note": "...",
  "createdBy": "admin",
  "createdAt": "2026-05-05T07:30:00Z",
  "updatedAt": "2026-05-05T08:00:00Z"
}
```

---

## Payment

### GET `/orders/:id/payments` 🔒
### POST `/orders/:id/payments` 🔒
Body:
```json
{ "amount": 250000, "currency": "VND", "method": "BANK_TRANSFER",
  "kind": "PAYMENT", "referenceNo": "FT2026...", "paidAt": "2026-05-08T10:00:00Z", "note": "" }
```
- `currency` phải = `order.currency` (validate, lỗi `422 BUSINESS_RULE`).
- Sau insert: recompute `order.paidAmount` & `paymentStatus`.

### DELETE `/payments/:id` 🛡️
Recompute lại order.

---

## Mã lỗi

| HTTP | code | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body/query/params sai |
| 401 | `UNAUTHORIZED` | Thiếu/sai JWT, sai login |
| 403 | `FORBIDDEN` | STAFF gọi endpoint chỉ ADMIN |
| 404 | `NOT_FOUND` | Resource không tồn tại |
| 409 | `CONFLICT` / `PRODUCT_NOT_AVAILABLE` | Hết xe, trạng thái không cho phép, giảm `quantity` < đang hold |
| 422 | `BUSINESS_RULE` | Vi phạm rule (currency mismatch, check-in khi chưa check-out, ...) |
| 500 | `INTERNAL_ERROR` | Lỗi server không xác định |
