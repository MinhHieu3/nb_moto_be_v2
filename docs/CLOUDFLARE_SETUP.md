# Cloudflare Setup — D1 + R2

Tất cả thông tin nhạy cảm (account ID, API token, database ID, R2 keys) **phải** lưu trong `.env` (xem [`ENV.md`](ENV.md)). Không hardcode vào code.

## 1. Tạo Cloudflare D1

### Yêu cầu
- Tài khoản Cloudflare (Free plan đủ dùng để bắt đầu).
- Cài `wrangler` CLI: `npm i -g wrangler` rồi `wrangler login`.

### Các bước
```bash
# 1. Tạo database
wrangler d1 create moto-rental
# → output: database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"

# 2. Áp dụng migration
wrangler d1 execute moto-rental --remote --file=migrations/0001_init.sql
wrangler d1 execute moto-rental --remote --file=migrations/0002_seed_master_data.sql

# 3. Test
wrangler d1 execute moto-rental --remote --command="SELECT * FROM rental_status;"
```

### Lấy thông tin để điền vào `.env`
- **`CLOUDFLARE_ACCOUNT_ID`**: Cloudflare dashboard → Workers & Pages → bên phải có "Account ID".
- **`CLOUDFLARE_D1_DATABASE_ID`**: in ra từ `wrangler d1 create` ở trên (hoặc `wrangler d1 list`).
- **`CLOUDFLARE_API_TOKEN`**: Dashboard → My Profile → API Tokens → Create Token → "Custom token" với quyền:
  - `Account` → `D1` → `Edit`
  - `Account` → `Workers R2 Storage` → `Edit` (nếu dùng R2)

## 2. Gọi D1 từ Node.js (REST API)

D1 expose REST endpoint:
```
POST https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/d1/database/{DATABASE_ID}/query
Authorization: Bearer {API_TOKEN}
Content-Type: application/json

Body:
{
  "sql": "SELECT * FROM product WHERE id = ?",
  "params": [1]
}
```

Module `src/db/d1Client.js` sẽ wrap endpoint này và đọc các biến từ `.env` qua `src/config/env.js`. Không file nào ngoài `env.js` được phép đọc `process.env` trực tiếp.

## 3. Tạo R2 bucket (cho ảnh)

```bash
wrangler r2 bucket create moto-rental-uploads
```

Tạo R2 Access Key:
- Dashboard → R2 → Manage R2 API Tokens → Create API Token → Permissions: Object Read & Write.
- Lưu `accessKeyId` + `secretAccessKey` + `endpoint` vào `.env`.

## 4. Local development

Để chạy local mà vẫn dùng D1 thật (Cloudflare không có "D1 emulator" hoàn chỉnh cho HTTP API), khuyến nghị tạo **2 database** trên Cloudflare:
- `moto-rental` (production)
- `moto-rental-dev` (development)

`.env` dùng `moto-rental-dev`, `.env.production` dùng `moto-rental`.

## 5. Backup

D1 hỗ trợ export:
```bash
wrangler d1 export moto-rental --remote --output=backup-$(date +%Y%m%d).sql
```
Khuyến nghị chạy cron 1 lần/ngày, lưu lên R2 hoặc S3.
