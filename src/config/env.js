import 'dotenv/config';
import { z } from 'zod';

const userObjectSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(6),
  fullName: z.string().min(1),
});
const userArraySchema = z.array(userObjectSchema);

const jsonUsers = z.string().transform((raw, ctx) => {
  try {
    return userArraySchema.parse(JSON.parse(raw));
  } catch (err) {
    ctx.addIssue({
      code: 'custom',
      message: 'phải là JSON mảng users hợp lệ: ' + err.message,
    });
    return z.NEVER;
  }
});

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  API_PREFIX: z.string().default('/api/v1'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error']).default('info'),
  CORS_ORIGINS: z.string().default('*'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().default(120),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET phải ≥ 32 ký tự'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  ADMIN_USERS: jsonUsers,
  STAFF_USERS: jsonUsers.default('[]'),

  CLOUDFLARE_ACCOUNT_ID: z.string().min(1),
  CLOUDFLARE_API_TOKEN: z.string().min(1),
  CLOUDFLARE_D1_DATABASE_ID: z.string().min(1),
  CLOUDFLARE_D1_API_BASE: z
    .string()
    .url()
    .default('https://api.cloudflare.com/client/v4'),

  DEFAULT_CURRENCY: z.enum(['VND', 'USD']).default('VND'),
  ALLOWED_CURRENCIES: z
    .string()
    .default('VND,USD')
    .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean)),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const allUsers = [...parsed.data.ADMIN_USERS, ...parsed.data.STAFF_USERS];
const seen = new Set();
for (const u of allUsers) {
  if (seen.has(u.username)) {
    console.error(`❌ username trùng giữa ADMIN/STAFF: ${u.username}`);
    process.exit(1);
  }
  seen.add(u.username);
}

export const env = Object.freeze(parsed.data);

export function findUser(username) {
  for (const u of env.ADMIN_USERS) if (u.username === username) return { ...u, role: 'ADMIN' };
  for (const u of env.STAFF_USERS) if (u.username === username) return { ...u, role: 'STAFF' };
  return null;
}

export function isAllowedCurrency(c) {
  return env.ALLOWED_CURRENCIES.includes(c);
}

export function dumpSafe() {
  const safe = ['NODE_ENV', 'PORT', 'HOST', 'API_PREFIX', 'LOG_LEVEL', 'CORS_ORIGINS', 'DEFAULT_CURRENCY'];
  return Object.fromEntries(safe.map((k) => [k, env[k]]));
}
