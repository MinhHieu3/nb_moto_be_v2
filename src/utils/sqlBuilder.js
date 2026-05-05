// Helpers to build SQL fragments that keep models concise.

/** Build "col1 = ?, col2 = ?, ..." from a fields object using a camel→snake column map. */
export function buildSet(map, fields, transform = {}) {
  const sets = []; const params = [];
  for (const [k, col] of Object.entries(map)) {
    if (fields[k] === undefined) continue;
    sets.push(`${col} = ?`);
    params.push(transform[k] ? transform[k](fields[k]) : fields[k]);
  }
  return { sets, params };
}

/**
 * Split rows from a `SELECT *, COUNT(*) OVER () AS _total` query into items + total.
 * Removes _total from each row.
 */
export function splitWithTotal(rows) {
  if (!rows.length) return { items: [], total: 0 };
  const total = rows[0]._total ?? 0;
  const items = rows.map(({ _total, ...rest }) => rest);
  return { items, total };
}
