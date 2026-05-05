import * as model from './payment.model.js';
import * as orderModel from '../order/order.model.js';
import { run } from '../../db/d1Client.js';
import { NotFound, BusinessRule } from '../../utils/httpErrors.js';

/**
 * Manual recompute. Chỉ dùng khi `order.total_amount` đổi (vd extra_fee tăng/giảm)
 * vì trigger `payment_after_insert/delete` chỉ fire khi payment thay đổi.
 */
export async function recomputeOrderPayment(orderId) {
  await run(
    `UPDATE "order" SET
       paid_amount = COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = ?), 0),
       payment_status = CASE
         WHEN COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = ?), 0) >= total_amount
              AND total_amount > 0 THEN 'PAID'
         WHEN COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = ?), 0) > 0  THEN 'PARTIAL'
         WHEN COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = ?), 0) < 0  THEN 'REFUNDED'
         ELSE 'UNPAID'
       END,
       updated_at = datetime('now')
     WHERE id = ?`,
    [orderId, orderId, orderId, orderId, orderId],
  );
}

export async function listForOrder(orderId) {
  const items = await model.listByOrder(orderId);
  if (items.length === 0) {
    const order = await orderModel.findByIdRaw(orderId);
    if (!order) throw NotFound('Order not found');
  }
  return items;
}

export async function createForOrder(orderId, body, createdBy) {
  // Need to validate currency match → 1 SELECT, then 1 INSERT (trigger updates order).
  const order = await orderModel.findByIdRaw(orderId);
  if (!order) throw NotFound('Order not found');
  if (body.currency !== order.currency) {
    throw BusinessRule(`Currency của payment (${body.currency}) phải khớp với order (${order.currency})`);
  }
  // Trigger `payment_after_insert` tự cập nhật order.paid_amount / payment_status.
  return model.insert(orderId, body, createdBy);
}

export async function remove(id) {
  // Trigger `payment_after_delete` tự cập nhật order.
  const removed = await model.removeReturning(id);
  if (!removed) throw NotFound('Payment not found');
}
