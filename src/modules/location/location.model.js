import { all, first, run } from '../../db/d1Client.js';
import { rowToCamel, rowsToCamel } from '../../utils/caseMap.js';
import { buildSet, splitWithTotal } from '../../utils/sqlBuilder.js';

export async function findById(id) {
  return rowToCamel(await first('SELECT * FROM location WHERE id = ?', [id]));
}

export async function list({ q, active, limit, offset }) {
  const where = [];
  const params = [];
  if (q) { where.push('(name LIKE ? OR address LIKE ? OR phone LIKE ?)'); const like = `%${q}%`; params.push(like, like, like); }
  if (active !== undefined) { where.push('is_active = ?'); params.push(active); }
  const sqlWhere = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const rows = await all(
    `SELECT *, COUNT(*) OVER () AS _total FROM location ${sqlWhere} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  const { items, total } = splitWithTotal(rows);
  return { items: rowsToCamel(items), total };
}

export async function insert({ name, address, phone, isActive }) {
  return rowToCamel(await first(
    `INSERT INTO location (name, address, phone, is_active) VALUES (?, ?, ?, ?) RETURNING *`,
    [name, address, phone, isActive ? 1 : 0],
  ));
}

export async function update(id, fields) {
  const { sets, params } = buildSet(
    { name: 'name', address: 'address', phone: 'phone', isActive: 'is_active' },
    fields,
    { isActive: (v) => (v ? 1 : 0) },
  );
  if (!sets.length) return findById(id);
  sets.push(`updated_at = datetime('now')`);
  return rowToCamel(await first(
    `UPDATE location SET ${sets.join(', ')} WHERE id = ? RETURNING *`,
    [...params, id],
  ));
}

export async function remove(id) {
  const r = await run(`DELETE FROM location WHERE id = ?`, [id]);
  return r.changes > 0;
}
