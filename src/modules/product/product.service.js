import * as model from './product.model.js';
import { NotFound, Conflict, BadRequest } from '../../utils/httpErrors.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import { env, isAllowedCurrency } from '../../config/env.js';
import { first } from '../../db/d1Client.js';

export async function list(query) {
  const { page, limit, offset } = parsePagination(query);
  const { items, total } = await model.list({ ...query, limit, offset });
  return { items, meta: buildMeta({ page, limit, total }) };
}

export async function get(id) {
  const item = await model.findById(id);
  if (!item) throw NotFound('Product not found');
  return item;
}

export async function create(body) {
  const currency = body.currency ?? env.DEFAULT_CURRENCY;
  if (!isAllowedCurrency(currency)) throw BadRequest(`Currency không hợp lệ: ${currency}`);
  return model.insert({
    ...body,
    currency,
    quantity: body.quantity ?? 1,
    isActive: body.isActive ?? true,
  });
}

export async function update(id, body) {
  const current = await model.findById(id);
  if (!current) throw NotFound('Product not found');
  if (body.currency && !isAllowedCurrency(body.currency)) {
    throw BadRequest(`Currency không hợp lệ: ${body.currency}`);
  }
  let quantityDelta;
  if (body.quantity !== undefined && body.quantity !== current.quantity) {
    const held = current.quantity - current.availableQty;
    if (body.quantity < held) {
      throw Conflict(`Không thể giảm quantity xuống ${body.quantity} vì có ${held} đơn đang giữ xe`);
    }
    quantityDelta = body.quantity - current.quantity;
  }
  const updated = await model.update(id, body, { quantityDelta });
  if (!updated) throw NotFound('Product not found');
  return updated;
}

export async function remove(id) {
  const row = await first(
    `SELECT
       (SELECT COUNT(*) FROM "order" WHERE product_id = ? AND deleted_at IS NULL AND rental_status_id IN (1, 2)) AS active_orders,
       (SELECT 1 FROM product WHERE id = ? AND deleted_at IS NULL) AS exists_flag`,
    [id, id],
  );
  if (!row?.exists_flag) throw NotFound('Product not found');
  if ((row.active_orders ?? 0) > 0) throw Conflict('Sản phẩm còn đơn BOOKED/RENTING, không thể xoá');
  await model.softDelete(id);
}
