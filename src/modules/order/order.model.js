import { all, first, run } from '../../db/d1Client.js';
import { rowToCamel } from '../../utils/caseMap.js';
import { buildSet, splitWithTotal } from '../../utils/sqlBuilder.js';

const TABLE = '"order"';

const SELECT_JOIN = `
  SELECT o.*,
         p.name AS product_name,
         l.name AS location_name,
         rs.status AS status_code, rs.label AS status_label,
         rt.name AS rental_type_name, rt.unit_hours AS rental_type_unit_hours
  FROM "order" o
  LEFT JOIN product p        ON p.id = o.product_id
  LEFT JOIN location l       ON l.id = o.location_id
  LEFT JOIN rental_status rs ON rs.id = o.rental_status_id
  LEFT JOIN rental_type rt   ON rt.id = o.rental_type_id
`;

export async function findById(id) {
  const row = await first(`${SELECT_JOIN} WHERE o.id = ? AND o.deleted_at IS NULL`, [id]);
  return row ? shape(row) : null;
}

export async function findByIdRaw(id) {
  return rowToCamel(await first(`SELECT * FROM ${TABLE} WHERE id = ? AND deleted_at IS NULL`, [id]));
}

export async function list(q) {
  const where = ['o.deleted_at IS NULL'];
  const params = [];
  if (q.q) {
    where.push('(o.phone LIKE ? OR o.order_code LIKE ? OR o.customer_name LIKE ?)');
    const like = `%${q.q}%`; params.push(like, like, like);
  }
  if (q.phone)         { where.push('o.phone = ?');             params.push(q.phone); }
  if (q.statusId)      { where.push('o.rental_status_id = ?');  params.push(q.statusId); }
  if (q.paymentStatus) { where.push('o.payment_status = ?');    params.push(q.paymentStatus); }
  if (q.locationId)    { where.push('o.location_id = ?');       params.push(q.locationId); }
  if (q.productId)     { where.push('o.product_id = ?');        params.push(q.productId); }
  if (q.pickupFrom)    { where.push('o.pickup_at >= ?');        params.push(q.pickupFrom); }
  if (q.pickupTo)      { where.push('o.pickup_at <= ?');        params.push(q.pickupTo); }
  if (q.currency)      { where.push('o.currency = ?');          params.push(q.currency); }
  const sqlWhere = `WHERE ${where.join(' AND ')}`;

  const sortMap = {
    'pickup_at':   'o.pickup_at ASC',
    '-pickup_at':  'o.pickup_at DESC',
    'created_at':  'o.created_at ASC',
    '-created_at': 'o.created_at DESC',
  };
  const orderBy = sortMap[q.sort] || 'o.created_at DESC';

  const rows = await all(
    `${SELECT_JOIN.replace('SELECT o.*', 'SELECT o.*, COUNT(*) OVER () AS _total')}
     ${sqlWhere} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    [...params, q.limit, q.offset],
  );
  const { items, total } = splitWithTotal(rows);
  return { items: items.map(shape), total };
}

export async function listByPhone(phone, { limit, offset }) {
  const rows = await all(
    `${SELECT_JOIN.replace('SELECT o.*', 'SELECT o.*, COUNT(*) OVER () AS _total')}
     WHERE o.phone = ? AND o.deleted_at IS NULL ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
    [phone, limit, offset],
  );
  const { items, total } = splitWithTotal(rows);
  return { items: items.map(shape), total };
}

export async function summaryByPhone(phone) {
  const row = await first(
    `SELECT customer_name, email, cccd, customer_address, driver_license_no,
            COUNT(*) AS total_orders, MAX(created_at) AS last_order_at
     FROM ${TABLE}
     WHERE phone = ? AND deleted_at IS NULL
     GROUP BY phone
     ORDER BY MAX(created_at) DESC LIMIT 1`,
    [phone],
  );
  if (!row) return null;
  return {
    phone,
    lastCustomerInfo: {
      name: row.customer_name, email: row.email, cccd: row.cccd,
      address: row.customer_address, driverLicenseNo: row.driver_license_no,
    },
    totalOrders: row.total_orders,
    lastOrderAt: row.last_order_at,
  };
}

/** Insert + set order_code in a single multi-statement transaction (1 round-trip). */
export async function insertWithCode({ b, currency, subtotal, total, createdBy }) {
  // Multi-statement: D1 runs both inside one connection/transaction.
  const cols = `(
    order_code,
    customer_name, phone, email, cccd, customer_address,
    cccd_image_front, cccd_image_back, driver_license_no, driver_license_image,
    product_id, location_id, rental_status_id, rental_type_id,
    pickup_at, return_at, rental_units,
    currency, unit_price, subtotal_amount, discount_amount, extra_fee_amount, extra_fee_note,
    deposit_amount, total_amount, payment_method,
    odometer_pickup, fuel_level_pickup, vehicle_condition_pickup, pickup_image_urls,
    note, created_by
  )`;
  const placeholders = `('PENDING', ${new Array(31).fill('?').join(', ')})`;
  const params = [
    b.customer.name, b.customer.phone, b.customer.email ?? null, b.customer.cccd, b.customer.address ?? null,
    b.customer.cccdImageFront ?? null, b.customer.cccdImageBack ?? null,
    b.customer.driverLicenseNo ?? null, b.customer.driverLicenseImage ?? null,
    b.productId, b.locationId, b.rentalStatusId, b.rentalTypeId,
    b.pickupAt, b.returnAt, b.rentalUnits,
    currency, b.unitPrice, subtotal, b.discountAmount ?? 0, b.extraFeeAmount ?? 0, b.extraFeeNote ?? null,
    b.depositAmount ?? 0, total, b.paymentMethod ?? null,
    b.vehicleCheck?.odometerPickup ?? null,
    b.vehicleCheck?.fuelLevelPickup ?? null,
    b.vehicleCheck?.vehicleConditionPickup ?? null,
    b.vehicleCheck?.pickupImageUrls ? JSON.stringify(b.vehicleCheck.pickupImageUrls) : null,
    b.note ?? null, createdBy ?? null,
  ];
  // 1 round-trip. Trigger `order_set_code` (migration 0003) tự update order_code
  // sau INSERT. RETURNING trả id ngay; order_code = 'ORD-<padded id>' (do trigger set,
  // SELECT join sau sẽ lấy giá trị đúng).
  const r = await first(
    `INSERT INTO ${TABLE} ${cols} VALUES ${placeholders} RETURNING id`,
    params,
  );
  return r.id;
}

export async function updateGeneral(id, b) {
  const { sets, params } = buildSet(
    {
      pickupAt: 'pickup_at', returnAt: 'return_at', rentalUnits: 'rental_units',
      unitPrice: 'unit_price', discountAmount: 'discount_amount',
      extraFeeAmount: 'extra_fee_amount', extraFeeNote: 'extra_fee_note',
      paymentMethod: 'payment_method', note: 'note',
    },
    b,
  );
  if (b.customer) {
    const { sets: cs, params: cp } = buildSet(
      {
        name: 'customer_name', phone: 'phone', email: 'email', cccd: 'cccd',
        address: 'customer_address', cccdImageFront: 'cccd_image_front', cccdImageBack: 'cccd_image_back',
        driverLicenseNo: 'driver_license_no', driverLicenseImage: 'driver_license_image',
      },
      b.customer,
    );
    sets.push(...cs); params.push(...cp);
  }
  if (!sets.length) return false;
  sets.push(`updated_at = datetime('now')`);
  const r = await run(
    `UPDATE ${TABLE} SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
    [...params, id],
  );
  return r.changes > 0;
}

/** Recompute subtotal/total from current row values in a single UPDATE. */
export async function recomputeAndStoreTotals(id) {
  await run(
    `UPDATE ${TABLE}
     SET subtotal_amount = unit_price * rental_units,
         total_amount    = unit_price * rental_units - discount_amount + extra_fee_amount,
         updated_at      = datetime('now')
     WHERE id = ?`,
    [id],
  );
}

export async function setStatus(id, statusId) {
  await run(
    `UPDATE ${TABLE} SET rental_status_id = ?, updated_at = datetime('now') WHERE id = ?`,
    [statusId, id],
  );
}

export async function setPickupCheck(id, b) {
  const { sets, params } = buildSet(
    {
      odometerPickup: 'odometer_pickup',
      fuelLevelPickup: 'fuel_level_pickup',
      vehicleConditionPickup: 'vehicle_condition_pickup',
    },
    b,
  );
  if (b.pickupImageUrls !== undefined) {
    sets.push('pickup_image_urls = ?'); params.push(JSON.stringify(b.pickupImageUrls));
  }
  if (!sets.length) return;
  sets.push(`updated_at = datetime('now')`);
  await run(`UPDATE ${TABLE} SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
}

export async function setReturnCheck(id, b) {
  const { sets, params } = buildSet(
    {
      odometerReturn: 'odometer_return',
      fuelLevelReturn: 'fuel_level_return',
      vehicleConditionReturn: 'vehicle_condition_return',
      extraFeeAmount: 'extra_fee_amount',
      extraFeeNote: 'extra_fee_note',
    },
    b,
  );
  if (b.returnImageUrls !== undefined) {
    sets.push('return_image_urls = ?'); params.push(JSON.stringify(b.returnImageUrls));
  }
  if (b.actualReturnAt) { sets.push('actual_return_at = ?'); params.push(b.actualReturnAt); }
  else                  { sets.push(`actual_return_at = datetime('now')`); }
  sets.push(`updated_at = datetime('now')`);
  await run(`UPDATE ${TABLE} SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
}

export async function changeProduct(id, productId, unitPrice, currency) {
  const sets = ['product_id = ?'];
  const params = [productId];
  if (unitPrice !== undefined) { sets.push('unit_price = ?'); params.push(unitPrice); }
  if (currency)               { sets.push('currency = ?');   params.push(currency); }
  sets.push(`updated_at = datetime('now')`);
  await run(`UPDATE ${TABLE} SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
}

export async function softDelete(id) {
  const r = await first(
    `UPDATE ${TABLE} SET deleted_at = datetime('now') WHERE id = ? AND deleted_at IS NULL RETURNING id`,
    [id],
  );
  return !!r;
}

// ── Helpers ────────────────────────────────────────────────────────────────
function safeJsonArray(s) { try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch { return []; } }

function shape(r) {
  return {
    id: r.id,
    orderCode: r.order_code,
    customer: {
      name: r.customer_name, phone: r.phone, email: r.email,
      cccd: r.cccd, address: r.customer_address,
      cccdImageFront: r.cccd_image_front, cccdImageBack: r.cccd_image_back,
      driverLicenseNo: r.driver_license_no, driverLicenseImage: r.driver_license_image,
    },
    product:  { id: r.product_id,  name: r.product_name },
    location: { id: r.location_id, name: r.location_name },
    status:     { id: r.rental_status_id, code: r.status_code, label: r.status_label },
    rentalType: { id: r.rental_type_id, name: r.rental_type_name, unitHours: r.rental_type_unit_hours },
    schedule: {
      pickupAt: r.pickup_at, returnAt: r.return_at,
      actualReturnAt: r.actual_return_at, rentalUnits: r.rental_units,
    },
    money: {
      currency: r.currency,
      unitPrice: r.unit_price, subtotalAmount: r.subtotal_amount,
      discountAmount: r.discount_amount, extraFeeAmount: r.extra_fee_amount, extraFeeNote: r.extra_fee_note,
      depositAmount: r.deposit_amount, totalAmount: r.total_amount,
      paidAmount: r.paid_amount, paymentStatus: r.payment_status, paymentMethod: r.payment_method,
    },
    vehicleCheck: {
      odometerPickup: r.odometer_pickup, odometerReturn: r.odometer_return,
      fuelLevelPickup: r.fuel_level_pickup, fuelLevelReturn: r.fuel_level_return,
      vehicleConditionPickup: r.vehicle_condition_pickup,
      vehicleConditionReturn: r.vehicle_condition_return,
      pickupImageUrls: r.pickup_image_urls ? safeJsonArray(r.pickup_image_urls) : [],
      returnImageUrls: r.return_image_urls ? safeJsonArray(r.return_image_urls) : [],
    },
    note: r.note, createdBy: r.created_by,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
