import { all, first, run } from '../../db/d1Client.js';
import { rowToCamel, rowsToCamel } from '../../utils/caseMap.js';
import { buildSet, splitWithTotal } from '../../utils/sqlBuilder.js';

const baseSelect = `SELECT * FROM product`;
const notDeleted = `deleted_at IS NULL`;

export async function findById(id) {
  return rowToCamel(await first(`${baseSelect} WHERE id = ? AND ${notDeleted}`, [id]));
}

export async function list(q) {
  const where = [notDeleted];
  const params = [];
  if (q.q)         { where.push('name LIKE ?'); params.push(`%${q.q}%`); }
  if (q.locationId){ where.push('location_id = ?'); params.push(q.locationId); }
  if (q.category)  { where.push('category = ?'); params.push(q.category); }
  if (q.available) { where.push('available_qty > 0'); }
  if (q.priceMin !== undefined) { where.push('price >= ?'); params.push(q.priceMin); }
  if (q.priceMax !== undefined) { where.push('price <= ?'); params.push(q.priceMax); }
  if (q.currency)  { where.push('currency = ?'); params.push(q.currency); }
  const sqlWhere = `WHERE ${where.join(' AND ')}`;

  const rows = await all(
    `SELECT *, COUNT(*) OVER () AS _total FROM product ${sqlWhere} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, q.limit, q.offset],
  );
  const { items, total } = splitWithTotal(rows);
  return { items: rowsToCamel(items), total };
}

export async function insert(b) {
  return rowToCamel(await first(
    `INSERT INTO product (name, image, category, description, price, currency, quantity, available_qty, location_id, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
    [
      b.name, b.image ?? null, b.category ?? null, b.description ?? null,
      b.price, b.currency, b.quantity, b.quantity,
      b.locationId ?? null, b.isActive ? 1 : 0,
    ],
  ));
}

export async function update(id, b, { quantityDelta } = {}) {
  const { sets, params } = buildSet(
    {
      name: 'name', image: 'image', category: 'category', description: 'description',
      price: 'price', currency: 'currency', locationId: 'location_id', isActive: 'is_active',
    },
    b,
    { isActive: (v) => (v ? 1 : 0) },
  );
  if (b.quantity !== undefined) {
    sets.push('quantity = ?');
    params.push(b.quantity);
    if (quantityDelta) {
      sets.push('available_qty = available_qty + ?');
      params.push(quantityDelta);
    }
  }
  if (!sets.length) return findById(id);
  sets.push(`updated_at = datetime('now')`);
  return rowToCamel(await first(
    `UPDATE product SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL RETURNING *`,
    [...params, id],
  ));
}

export async function softDelete(id) {
  const r = await first(
    `UPDATE product SET deleted_at = datetime('now') WHERE id = ? AND deleted_at IS NULL RETURNING id`,
    [id],
  );
  return !!r;
}

/**
 * Atomic hold + return product info in one round-trip.
 * Returns the product row if a unit was held, null otherwise.
 */
export async function holdAndFetch(id) {
  return rowToCamel(await first(
    `UPDATE product
     SET available_qty = available_qty - 1, updated_at = datetime('now')
     WHERE id = ? AND deleted_at IS NULL AND is_active = 1 AND available_qty > 0
     RETURNING *`,
    [id],
  ));
}

export async function release(id) {
  const r = await first(
    `UPDATE product SET available_qty = MIN(quantity, available_qty + 1), updated_at = datetime('now')
     WHERE id = ? RETURNING id`,
    [id],
  );
  return !!r;
}
