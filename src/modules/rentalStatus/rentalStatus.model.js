import { all, first } from '../../db/d1Client.js';
import { rowToCamel, rowsToCamel } from '../../utils/caseMap.js';
import { buildSet } from '../../utils/sqlBuilder.js';

export async function listAll() {
  return rowsToCamel(await all('SELECT * FROM rental_status ORDER BY id ASC'));
}

export async function findById(id) {
  return rowToCamel(await first('SELECT * FROM rental_status WHERE id = ?', [id]));
}

export async function findByStatus(status) {
  return rowToCamel(await first('SELECT * FROM rental_status WHERE status = ?', [status]));
}

export async function insert(b) {
  return rowToCamel(await first(
    `INSERT INTO rental_status (status, label, backup_1, backup_2)
     VALUES (?, ?, ?, ?) RETURNING *`,
    [b.status, b.label, b.backup1 ?? null, b.backup2 ?? null],
  ));
}

export async function update(id, b) {
  const { sets, params } = buildSet(
    { status: 'status', label: 'label', backup1: 'backup_1', backup2: 'backup_2' },
    b,
  );
  if (!sets.length) return findById(id);
  sets.push(`updated_at = datetime('now')`);
  return rowToCamel(await first(
    `UPDATE rental_status SET ${sets.join(', ')} WHERE id = ? RETURNING *`,
    [...params, id],
  ));
}

export async function remove(id) {
  const r = await first(`DELETE FROM rental_status WHERE id = ? RETURNING id`, [id]);
  return !!r;
}
