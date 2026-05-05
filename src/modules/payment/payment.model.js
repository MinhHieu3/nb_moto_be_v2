import { all, first } from '../../db/d1Client.js';
import { rowToCamel, rowsToCamel } from '../../utils/caseMap.js';

export async function listByOrder(orderId) {
  return rowsToCamel(await all(
    'SELECT * FROM payment WHERE order_id = ? ORDER BY paid_at ASC, id ASC',
    [orderId],
  ));
}

export async function findById(id) {
  return rowToCamel(await first('SELECT * FROM payment WHERE id = ?', [id]));
}

export async function insert(orderId, b, createdBy) {
  return rowToCamel(await first(
    `INSERT INTO payment (order_id, amount, currency, method, kind, reference_no, paid_at, note, created_by)
     VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')), ?, ?)
     RETURNING *`,
    [orderId, b.amount, b.currency, b.method, b.kind, b.referenceNo ?? null,
     b.paidAt ?? null, b.note ?? null, createdBy ?? null],
  ));
}

/** Delete and return the deleted row (so callers know order_id without a pre-SELECT). */
export async function removeReturning(id) {
  return rowToCamel(await first('DELETE FROM payment WHERE id = ? RETURNING *', [id]));
}
