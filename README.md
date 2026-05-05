# Moto NB Backend — Hệ thống cho thuê xe

Backend Node.js (Express, JavaScript thuần) cho dịch vụ cho thuê xe máy / ô tô, bao gồm quản lý xe (product), khách thuê, đơn thuê (order), điểm thuê (location), trạng thái thuê và thanh toán.

Database: **Cloudflare D1** (SQLite serverless) — truy cập qua REST API từ Node.js.
File / ảnh: **Cloudflare R2** (tuỳ chọn, dùng cho ảnh xe).

## Stack

| Thành phần | Lựa chọn |
|---|---|
| Ngôn ngữ | JavaScript (ES Modules) |
| Runtime | Node.js ≥ 20 |
| Framework | Express 4 |
| Database | Cloudflare D1 (SQLite) qua REST API |
| Validation | Zod |
| Auth | JWT (jsonwebtoken) + bcrypt |
| Logging | pino |
| Test | Vitest + Supertest |
| Lint/Format | ESLint + Prettier |

## Mô hình kiến trúc

MVC chuẩn (xem `docs/ARCHITECTURE.md`):

```
Request → Route → Middleware (auth, validate) → Controller → Service → Model (D1) → Response
```

## Cấu hình

**Toàn bộ cấu hình đặt trong `.env`** (port, JWT secret, Cloudflare account/token/D1 ID, R2 keys...). Không hardcode bất kỳ giá trị nào vào source. Chi tiết và `.env.example` xem [`docs/ENV.md`](docs/ENV.md).

## Tài liệu

| File | Nội dung |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Cấu trúc thư mục, luồng dữ liệu, quy ước code |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Toàn bộ schema, các trường bổ sung trong `order`, migration |
| [`docs/API.md`](docs/API.md) | Đặc tả tất cả endpoint, request/response, mã lỗi |
| [`docs/ENV.md`](docs/ENV.md) | Danh sách biến môi trường, `.env.example`, validate bằng Zod |
| [`docs/CLOUDFLARE_SETUP.md`](docs/CLOUDFLARE_SETUP.md) | Hướng dẫn tạo D1, R2, lấy API token |

## Chạy local

```bash
# 1. Cài deps
npm install

# 2. Tạo .env từ template, điền giá trị thật
cp .env.example .env
# Mở .env, điền:
#   - JWT_SECRET (≥ 32 ký tự ngẫu nhiên)
#   - ADMIN_USERS, STAFF_USERS (JSON, BAO BẰNG NHÁY ĐƠN — xem docs/ENV.md)
#   - CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID

# 3. Áp migration lên D1 (dùng wrangler — xem docs/CLOUDFLARE_SETUP.md)
wrangler d1 execute moto-rental --remote --file=migrations/0001_init.sql
wrangler d1 execute moto-rental --remote --file=migrations/0002_seed_master_data.sql

# 4. Chạy dev (auto-reload)
npm run dev
# → http://0.0.0.0:3000/api/v1/health
```

## Smoke test (sau khi chạy)

```bash
curl http://localhost:3000/api/v1/health
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"<mật khẩu trong .env>"}'
```
