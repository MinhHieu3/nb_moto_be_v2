import { all, first } from '../../db/d1Client.js';
import { rowToCamel, rowsToCamel } from '../../utils/caseMap.js';
import { buildSet } from '../../utils/sqlBuilder.js';

export async function listAll() {
  return rowsToCamel(await all('SELECT * FROM rental_type ORDER BY id ASC'));
}

export async function findById(id) {
  return rowToCamel(await first('SELECT * FROM rental_type WHERE id = ?', [id]));
}

export async function findByName(name) {
  return rowToCamel(await first('SELECT * FROM rental_type WHERE name = ?', [name]));
}

export async function insert(b) {
  return rowToCamel(await first(
    `INSERT INTO rental_type (name, label, unit_hours) VALUES (?, ?, ?) RETURNING *`,
    [b.name, b.label, b.unitHours],
  ));
}

export async function update(id, b) {
  const { sets, params } = buildSet(
    { name: 'name', label: 'label', unitHours: 'unit_hours' },
    b,
  );
  if (!sets.length) return findById(id);
  sets.push(`updated_at = datetime('now')`);
  return rowToCamel(await first(
    `UPDATE rental_type SET ${sets.join(', ')} WHERE id = ? RETURNING *`,
    [...params, id],
  ));
}

export async function remove(id) {
  const r = await first(`DELETE FROM rental_type WHERE id = ? RETURNING id`, [id]);
  return !!r;
}
