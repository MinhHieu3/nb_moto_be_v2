import { Agent, fetch as undiciFetch } from 'undici';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { Internal } from '../utils/httpErrors.js';

const QUERY_URL =
  `${env.CLOUDFLARE_D1_API_BASE}/accounts/${env.CLOUDFLARE_ACCOUNT_ID}` +
  `/d1/database/${env.CLOUDFLARE_D1_DATABASE_ID}/query`;

const HEADERS = {
  Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
  'Content-Type': 'application/json',
  // ask Cloudflare to gzip the response — much smaller over the wire
  'Accept-Encoding': 'gzip, br',
};

// Persistent connection pool to api.cloudflare.com.
// Reusing TLS sessions saves ~50–150ms per query after the first.
const dispatcher = new Agent({
  keepAliveTimeout: 60_000,        // keep idle sockets alive 60s
  keepAliveMaxTimeout: 600_000,    // hard cap 10 min
  connections: 32,                 // up to 32 concurrent sockets per origin
  pipelining: 1,
  headersTimeout: 30_000,
  bodyTimeout: 30_000,
});

async function callD1(body) {
  let resp;
  try {
    resp = await undiciFetch(QUERY_URL, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify(body),
      dispatcher,
    });
  } catch (e) {
    logger.error({ err: e.message }, 'D1 fetch failed');
    throw Internal('D1 connection error');
  }
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok || json.success === false) {
    logger.error({ status: resp.status, errors: json.errors }, 'D1 returned error');
    const msg = json?.errors?.[0]?.message || `D1 HTTP ${resp.status}`;
    throw Internal(msg);
  }
  return json.result || [];
}

// Single statement helpers ---------------------------------------------------

export async function exec(sql, params = []) {
  const result = await callD1({ sql, params });
  return result[0] || { results: [], meta: {} };
}

export async function all(sql, params = []) {
  const r = await exec(sql, params);
  return r.results || [];
}

export async function first(sql, params = []) {
  const rows = await all(sql, params);
  return rows[0] || null;
}

/** INSERT/UPDATE/DELETE — returns { changes, lastRowId } */
export async function run(sql, params = []) {
  const r = await exec(sql, params);
  const meta = r.meta || {};
  return {
    changes: meta.changes ?? 0,
    lastRowId: meta.last_row_id ?? null,
  };
}

// Batch (transaction) --------------------------------------------------------

/**
 * Execute statements as a single D1 transaction.
 * Each statement: { sql, params? }
 * Returns array of { results, meta, changes, lastRowId } in same order.
 */
export async function batch(statements) {
  if (!Array.isArray(statements) || statements.length === 0) return [];
  const body = statements.map((s) => ({ sql: s.sql, params: s.params || [] }));
  const result = await callD1(body);
  return result.map((r) => ({
    results: r.results || [],
    meta: r.meta || {},
    changes: r.meta?.changes ?? 0,
    lastRowId: r.meta?.last_row_id ?? null,
  }));
}
