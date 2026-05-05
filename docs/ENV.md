# Cấu hình môi trường (`.env`)

**Toàn bộ cấu hình của hệ thống đặt trong file `.env`** ở thư mục gốc dự án. Không hardcode bất kỳ giá trị nào (URL, secret, port, database id, **tài khoản admin/staff**...) vào source code.

## Quy tắc

1. **Nguồn duy nhất**: chỉ `src/config/env.js` được phép đọc `process.env`. Mọi nơi khác `import { env } from '../config/env.js'`.
2. **Validate khi khởi động**: dùng Zod, fail-fast nếu thiếu/sai biến bắt buộc.
3. **Không log giá trị nhạy cảm**: chỉ in các biến không nhạy cảm khi boot.
4. Phân tách: `.env` (local, gitignore) / `.env.example` (template, commit) / `.env.production` (chỉ trên server).

## Tài khoản ADMIN + STAFF qua `.env`

Theo yêu cầu: **không lưu user trong DB**. Mọi tài khoản khai báo trực tiếp trong `.env` dưới dạng JSON. App đọc lúc khởi động, parse, dùng để verify login.

```dotenv
# Mỗi user: { "username": "...", "password": "...", "fullName": "..." }
# Lưu ý: password ở dạng PLAINTEXT trong env (env đã là secret store).
ADMIN_USERS=[{"username":"admin","password":"AdminPass#123","fullName":"Admin"}]
STAFF_USERS=[{"username":"staff1","password":"StaffPass#1","fullName":"Nhân viên 1"},{"username":"staff2","password":"StaffPass#2","fullName":"Nhân viên 2"}]
```

- Khi login: tìm username trong `ADMIN_USERS` rồi `STAFF_USERS`, so password bằng so sánh hằng-thời-gian (`crypto.timingSafeEqual`).
- JWT payload: `{ sub: username, role: 'ADMIN'|'STAFF', fullName }`.
- Phân quyền:
  - `ADMIN`: tất cả.
  - `STAFF`: tất cả **trừ** `DELETE` (xoá `product`, `order`, `payment`) và `POST/PUT/DELETE` các bảng master (`location`, `rental_status`, `rental_type`).
- Đổi tài khoản = sửa `.env` rồi restart app.
- Không có endpoint quản lý user.

## Danh sách biến đầy đủ

### Server
| Biến | Bắt buộc | Default | Mô tả |
|---|---|---|---|
| `NODE_ENV` |  | `development` | `development` \| `production` \| `test` |
| `PORT` |  | `3000` | Cổng HTTP |
| `HOST` |  | `0.0.0.0` | |
| `API_PREFIX` |  | `/api/v1` | |
| `LOG_LEVEL` |  | `info` | `trace`\|`debug`\|`info`\|`warn`\|`error` |
| `CORS_ORIGINS` |  | `*` | Danh sách origin, ngăn cách dấu phẩy |
| `RATE_LIMIT_WINDOW_MS` |  | `60000` | |
| `RATE_LIMIT_MAX` |  | `120` | |

### Auth
| Biến | Bắt buộc | Default | Mô tả |
|---|---|---|---|
| `JWT_SECRET` | ✓ | — | ≥ 32 ký tự ngẫu nhiên |
| `JWT_EXPIRES_IN` |  | `7d` | |
| `ADMIN_USERS` | ✓ | — | JSON mảng `{username,password,fullName}` |
| `STAFF_USERS` |  | `[]` | JSON mảng (có thể rỗng) |

### Cloudflare D1
| Biến | Bắt buộc | Mô tả |
|---|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | ✓ | |
| `CLOUDFLARE_API_TOKEN` | ✓ | Quyền D1:Edit |
| `CLOUDFLARE_D1_DATABASE_ID` | ✓ | |
| `CLOUDFLARE_D1_API_BASE` |  | Default `https://api.cloudflare.com/client/v4` |

### Tiền tệ (mặc định)
| Biến | Default | Mô tả |
|---|---|---|
| `DEFAULT_CURRENCY` | `VND` | Currency mặc định khi tạo product/order nếu không chỉ định |
| `ALLOWED_CURRENCIES` | `VND,USD` | Danh sách currency hợp lệ |

> Không có cấu hình R2 — đã bỏ phần upload theo quyết định.

## File `.env.example` (sẽ commit)

```dotenv
# ─── Server ──────────────────────────────────────────
NODE_ENV=development
PORT=3000
HOST=0.0.0.0
API_PREFIX=/api/v1
LOG_LEVEL=info
CORS_ORIGINS=*
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=120

# ─── Auth ────────────────────────────────────────────
JWT_SECRET=replace-with-32+chars-random-string
JWT_EXPIRES_IN=7d

# Tài khoản admin/staff (JSON 1 dòng — đổi password trước khi dùng)
ADMIN_USERS=[{"username":"admin","password":"ChangeMe!Now","fullName":"Admin"}]
STAFF_USERS=[]

# ─── Cloudflare D1 ───────────────────────────────────
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_D1_DATABASE_ID=
CLOUDFLARE_D1_API_BASE=https://api.cloudflare.com/client/v4

# ─── Currency ────────────────────────────────────────
DEFAULT_CURRENCY=VND
ALLOWED_CURRENCIES=VND,USD
```

## `src/config/env.js` — phác thảo

```js
import 'dotenv/config';
import { z } from 'zod';

const userSchema = z.array(z.object({
  username: z.string().min(1),
  password: z.string().min(6),
  fullName: z.string().min(1),
}));

const jsonUsers = z.string().transform((s, ctx) => {
  try { return userSchema.parse(JSON.parse(s)); }
  catch (e) {
    ctx.addIssue({ code: 'custom', message: 'phải là JSON mảng users hợp lệ: ' + e.message });
    return z.NEVER;
  }
});

const schema = z.object({
  NODE_ENV: z.enum(['development','production','test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  API_PREFIX: z.string().default('/api/v1'),
  LOG_LEVEL: z.enum(['trace','debug','info','warn','error']).default('info'),
  CORS_ORIGINS: z.string().default('*'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().default(120),

  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('7d'),
  ADMIN_USERS: jsonUsers,
  STAFF_USERS: jsonUsers.default('[]'),

  CLOUDFLARE_ACCOUNT_ID: z.string().min(1),
  CLOUDFLARE_API_TOKEN: z.string().min(1),
  CLOUDFLARE_D1_DATABASE_ID: z.string().min(1),
  CLOUDFLARE_D1_API_BASE: z.string().url().default('https://api.cloudflare.com/client/v4'),

  DEFAULT_CURRENCY: z.enum(['VND','USD']).default('VND'),
  ALLOWED_CURRENCIES: z.string().default('VND,USD')
    .transform(s => s.split(',').map(x => x.trim()).filter(Boolean)),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}
// Đảm bảo username không trùng giữa admin và staff
const allUsers = [...parsed.data.ADMIN_USERS, ...parsed.data.STAFF_USERS];
const dup = allUsers.map(u => u.username).find((u, i, a) => a.indexOf(u) !== i);
if (dup) { console.error(`❌ username trùng giữa ADMIN/STAFF: ${dup}`); process.exit(1); }

export const env = Object.freeze(parsed.data);

export function findUser(username) {
  for (const u of env.ADMIN_USERS) if (u.username === username) return { ...u, role: 'ADMIN' };
  for (const u of env.STAFF_USERS) if (u.username === username) return { ...u, role: 'STAFF' };
  return null;
}

export function dumpSafe() {
  const safe = ['NODE_ENV','PORT','HOST','API_PREFIX','LOG_LEVEL','CORS_ORIGINS','DEFAULT_CURRENCY'];
  return Object.fromEntries(safe.map(k => [k, env[k]]));
}
```

## `.gitignore` đề xuất

```
node_modules/
.env
.env.*
!.env.example
*.log
coverage/
dist/
.DS_Store
```
