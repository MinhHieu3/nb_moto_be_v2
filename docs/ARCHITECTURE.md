# Kiến trúc — MVC

## Sơ đồ tổng

```
┌─────────┐   HTTP    ┌──────────┐    ┌─────────────┐    ┌──────────┐    ┌────────────┐
│ Client  │ ────────► │  Routes  │ ─► │ Middleware  │ ─► │Controller│ ─► │  Service   │
└─────────┘           └──────────┘    │ auth/valid. │    └──────────┘    └─────┬──────┘
      ▲                                └─────────────┘                          │
      │                                                                         ▼
      │                                                                   ┌──────────┐
      └───────────────── JSON response ◄─── Controller ◄──── Service ◄────│  Model   │
                                                                          └────┬─────┘
                                                                               │ SQL/REST
                                                                               ▼
                                                                   ┌─────────────────────┐
                                                                   │  Cloudflare D1      │
                                                                   │  (SQLite serverless)│
                                                                   └─────────────────────┘
```

**Vai trò các tầng**

| Tầng | Trách nhiệm | Không được làm |
|---|---|---|
| Route | Khai báo URL, gắn middleware, gọi controller | Logic nghiệp vụ, query DB |
| Middleware | Auth (JWT), validate (Zod), error handler, rate limit | Nghiệp vụ riêng cho 1 resource |
| Controller | Nhận `req`, gọi service, trả `res.json` | Truy cập DB trực tiếp |
| Service | Logic nghiệp vụ, transaction, gọi nhiều model | Đọc `req`/`res` |
| Model | Câu lệnh SQL, map row → object | Logic nghiệp vụ |
| db/d1Client | Gọi REST API D1, parse kết quả | Biết về resource cụ thể |

## Cấu trúc thư mục

```
moto-nb-backend/
├── README.md
├── package.json
├── .env.example
├── .eslintrc.json
├── .prettierrc
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   └── CLOUDFLARE_SETUP.md
├── migrations/
│   ├── 0001_init.sql
│   └── 0002_seed_master_data.sql
├── src/
│   ├── server.js                 # entry point: load env, start http
│   ├── app.js                    # cấu hình express, mount routes, error handler
│   ├── config/
│   │   ├── env.js                # đọc & validate biến môi trường
│   │   └── constants.js
│   ├── db/
│   │   ├── d1Client.js           # gọi REST API Cloudflare D1
│   │   └── queryBuilder.js       # helper build WHERE/LIMIT/OFFSET an toàn
│   ├── middleware/
│   │   ├── auth.js               # verify JWT, gắn req.user
│   │   ├── validate.js           # validate body/query/params bằng Zod
│   │   ├── errorHandler.js
│   │   └── notFound.js
│   ├── utils/
│   │   ├── apiResponse.js        # success(), error() chuẩn hoá response
│   │   ├── httpErrors.js         # class HttpError(status, code, msg)
│   │   ├── pagination.js
│   │   └── logger.js             # pino instance
│   ├── modules/                  # mỗi resource là 1 module độc lập
│   │   ├── auth/                 # KHÔNG có model — đọc user từ env
│   │   │   ├── auth.routes.js
│   │   │   ├── auth.controller.js
│   │   │   ├── auth.service.js   # verify password (timingSafeEqual), sign JWT
│   │   │   └── auth.schema.js    # Zod schema
│   │   ├── location/
│   │   │   ├── location.routes.js
│   │   │   ├── location.controller.js
│   │   │   ├── location.service.js
│   │   │   ├── location.model.js
│   │   │   └── location.schema.js
│   │   ├── rentalStatus/         # tương tự
│   │   ├── rentalType/
│   │   ├── product/              # bao gồm logic hold/release available_qty
│   │   ├── order/                # phức tạp nhất; sinh order_code, hold xe, snapshot giá
│   │   ├── payment/
│   │   └── customer/             # KHÔNG có bảng — tra cứu trên order theo phone
│   └── routes/
│       └── index.js              # gom tất cả module routes thành /api/v1
└── tests/
    ├── setup.js
    └── modules/
        └── order.test.js
```

## Quy ước

### Đặt tên
- File: `kebab-case` cho thư mục, `camelCase.kind.js` cho file (vd `order.controller.js`).
- Biến/hàm: `camelCase`. Class: `PascalCase`. Hằng số: `UPPER_SNAKE`.
- Bảng DB: `snake_case`, số ít (giữ nguyên schema gốc: `order`, `product`, ...).
- Cột DB: `snake_case`. JSON response: tự động chuyển sang `camelCase` ở tầng Model.

### Response chuẩn
Thành công:
```json
{ "success": true, "data": { ... }, "meta": { "page": 1, "limit": 20, "total": 100 } }
```
Lỗi:
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }
```

### Mã lỗi (`error.code`)
- `VALIDATION_ERROR` (400)
- `UNAUTHORIZED` (401)
- `FORBIDDEN` (403)
- `NOT_FOUND` (404)
- `CONFLICT` (409) — vd CCCD đã tồn tại, xe đã được thuê
- `INTERNAL_ERROR` (500)

### Versioning API
Tất cả endpoint dưới prefix `/api/v1`.

### Cấu hình
Toàn bộ cấu hình đọc từ `.env` qua đúng 1 file `src/config/env.js` (validate bằng Zod, fail-fast khi thiếu biến). Mọi module khác **không được** đọc `process.env` trực tiếp — luôn `import { env } from '../config/env.js'`. Chi tiết: [`ENV.md`](ENV.md).

### Migration
- File SQL trong `migrations/`, đặt tên `NNNN_description.sql`.
- Áp dụng bằng `wrangler d1 execute <db> --file=migrations/0001_init.sql` (xem `docs/CLOUDFLARE_SETUP.md`).

### Validation
Mọi `req.body`, `req.query`, `req.params` đều phải đi qua middleware `validate(schema)` với Zod schema đặt cùng module.

### Lỗi & exception
- Throw `HttpError` từ service. Controller không try/catch — dùng `express-async-errors` để bubble lên `errorHandler`.
- Không bao giờ trả raw error message của DB ra client.

### Auth
- 2 vai trò **ADMIN** và **STAFF**, đọc danh sách user từ `.env` (`ADMIN_USERS`, `STAFF_USERS`). KHÔNG có bảng user trong DB. Đổi user = sửa `.env` rồi restart.
- JWT (HS256), TTL theo `JWT_EXPIRES_IN`. Payload: `{ sub: username, role, fullName }`.
- Phân quyền (xem chi tiết ở `API.md`):
  - 🌐 công khai: `POST /auth/login`, `GET /locations`, `GET /rental-statuses`, `GET /rental-types`, `GET /products`, `GET /products/:id`.
  - 🔒 cần JWT (ADMIN hoặc STAFF): toàn bộ thao tác trên `order`, `payment`, customer lookup, tạo/sửa product.
  - 🛡️ chỉ ADMIN: mọi `DELETE`, `change-product`, mọi mutation của master data (`location`, `rental_status`, `rental_type`).

## Vì sao chọn cấu trúc này

- **Module theo resource** (thay vì controllers/, services/, models/ tách rời) giúp khi mở 1 chức năng (vd `order`) thấy hết file liên quan trong 1 thư mục — dễ maintain hơn khi codebase lớn dần.
- **Service tầng riêng** tách logic nghiệp vụ khỏi HTTP — sau này nếu thêm cron job hoặc CLI tool có thể tái dùng service mà không cần Express.
- **D1 qua REST** thay vì SDK riêng vì Node.js không có driver native cho D1; REST đơn giản, không khoá vào runtime Workers.
