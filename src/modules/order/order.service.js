import * as model from './order.model.js';
import * as productModel from '../product/product.model.js';
import * as paymentModel from '../payment/payment.model.js';
import { recomputeOrderPayment } from '../payment/payment.service.js';
import { NotFound, Conflict, BadRequest, BusinessRule } from '../../utils/httpErrors.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';
import { env, isAllowedCurrency } from '../../config/env.js';

// Status IDs from seed
const ST_BOOKED = 1, ST_RENTING = 2, ST_RETURNED = 3, ST_CANCELLED = 4, ST_OVERDUE = 5;

export async function list(query) {
  const { page, limit, offset } = parsePagination(query);
  const { items, total } = await model.list({ ...query, limit, offset });
  return { items, meta: buildMeta({ page, limit, total }) };
}

export async function get(id) {
  const item = await model.findById(id);
  if (!item) throw NotFound('Order not found');
  return item;
}

export async function create(body, createdBy) {
  const currency = body.currency ?? env.DEFAULT_CURRENCY;
  if (!isAllowedCurrency(currency)) throw BadRequest(`Currency không hợp lệ: ${currency}`);

  if (new Date(body.returnAt) <= new Date(body.pickupAt)) {
    throw BadRequest('returnAt phải sau pickupAt');
  }

  // 1 query: hold xe + lấy product info atomic. Nếu null → không tồn tại / inactive / hết xe.
  const product = await productModel.holdAndFetch(body.productId);
  if (!product) {
    // Vì holdAndFetch trả null cả 3 trường hợp (not found / inactive / out of stock),
    // ta phân biệt bằng 1 query SELECT chỉ khi LỖI (rare path).
    const probe = await productModel.findById(body.productId);
    if (!probe) throw NotFound('Product not found');
    if (!probe.isActive) throw Conflict('Product không khả dụng');
    throw Conflict('Hết xe khả dụng', 'PRODUCT_NOT_AVAILABLE');
  }

  let orderId;
  try {
    const subtotal = body.unitPrice * body.rentalUnits;
    const total    = subtotal - (body.discountAmount ?? 0) + (body.extraFeeAmount ?? 0);

    orderId = await model.insertWithCode({ b: body, currency, subtotal, total, createdBy });

    if (body.depositAmount && body.depositAmount > 0) {
      // Trigger payment_after_insert sẽ tự cập nhật paid_amount/payment_status.
      await paymentModel.insert(
        orderId,
        {
          amount: body.depositAmount,
          currency,
          method: body.paymentMethod ?? 'CASH',
          kind: 'DEPOSIT',
          referenceNo: null,
          paidAt: null,
          note: 'Tiền cọc khi tạo đơn',
        },
        createdBy,
      );
    }
  } catch (err) {
    await productModel.release(body.productId).catch(() => {});
    throw err;
  }

  return get(orderId);
}

export async function update(id, body) {
  const ok = await model.updateGeneral(id, body);
  if (!ok) throw NotFound('Order not found');

  if (body.unitPrice !== undefined || body.rentalUnits !== undefined ||
      body.discountAmount !== undefined || body.extraFeeAmount !== undefined) {
    await model.recomputeAndStoreTotals(id);
    await recomputeOrderPayment(id);
  }
  return get(id);
}

export async function checkOut(id, body) {
  const order = await model.findByIdRaw(id);
  if (!order) throw NotFound('Order not found');
  if (order.rentalStatusId !== ST_BOOKED) throw BusinessRule('Chỉ check-out đơn ở trạng thái BOOKED');
  await model.setPickupCheck(id, body);
  await model.setStatus(id, ST_RENTING);
  return get(id);
}

export async function checkIn(id, body) {
  const order = await model.findByIdRaw(id);
  if (!order) throw NotFound('Order not found');
  if (order.rentalStatusId !== ST_RENTING && order.rentalStatusId !== ST_OVERDUE) {
    throw BusinessRule('Chỉ check-in đơn đang RENTING hoặc OVERDUE');
  }
  await model.setReturnCheck(id, body);
  if (body.extraFeeAmount !== undefined) {
    await model.recomputeAndStoreTotals(id);
    await recomputeOrderPayment(id);
  }
  await model.setStatus(id, ST_RETURNED);
  await productModel.release(order.productId);
  return get(id);
}

export async function cancel(id, { reason }, createdBy) {
  const order = await model.findByIdRaw(id);
  if (!order) throw NotFound('Order not found');
  if (order.rentalStatusId === ST_CANCELLED) throw BusinessRule('Đơn đã ở trạng thái CANCELLED');
  if (order.rentalStatusId === ST_RENTING)   throw BusinessRule('Không thể huỷ đơn đang RENTING — phải check-in trước');

  await model.setStatus(id, ST_CANCELLED);
  if (reason) {
    await model.updateGeneral(id, { note: `[CANCELLED] ${reason}\n${order.note || ''}`.trim() });
  }
  await productModel.release(order.productId);

  if (order.depositAmount && order.depositAmount > 0) {
    // Trigger tự cập nhật paid_amount/payment_status.
    await paymentModel.insert(
      id,
      {
        amount: -order.depositAmount,
        currency: order.currency,
        method: order.paymentMethod ?? 'CASH',
        kind: 'REFUND',
        referenceNo: null,
        paidAt: null,
        note: 'Hoàn cọc do huỷ đơn',
      },
      createdBy,
    );
  }
  return get(id);
}

export async function changeProduct(id, { productId }) {
  const order = await model.findByIdRaw(id);
  if (!order) throw NotFound('Order not found');
  if (order.rentalStatusId === ST_RETURNED || order.rentalStatusId === ST_CANCELLED) {
    throw BusinessRule('Không đổi xe cho đơn đã RETURNED/CANCELLED');
  }
  if (productId === order.productId) return get(id);

  const newProduct = await productModel.holdAndFetch(productId);
  if (!newProduct) {
    const probe = await productModel.findById(productId);
    if (!probe) throw NotFound('Product mới không tồn tại');
    if (!probe.isActive) throw Conflict('Product mới không khả dụng');
    throw Conflict('Hết xe khả dụng cho product mới', 'PRODUCT_NOT_AVAILABLE');
  }

  try {
    await productModel.release(order.productId);
    await model.changeProduct(id, productId, newProduct.price, newProduct.currency);
    await model.recomputeAndStoreTotals(id);
    await recomputeOrderPayment(id);
  } catch (err) {
    await productModel.release(productId).catch(() => {});
    throw err;
  }
  return get(id);
}

export async function remove(id) {
  const order = await model.findByIdRaw(id);
  if (!order) throw NotFound('Order not found');
  if (order.rentalStatusId === ST_RENTING) throw BusinessRule('Không xoá được đơn đang RENTING');

  if (order.rentalStatusId === ST_BOOKED) {
    await productModel.release(order.productId);
  }
  await model.softDelete(id);
}

export async function getCustomerSummary(phone) {
  const summary = await model.summaryByPhone(phone);
  if (!summary) throw NotFound('Không có đơn nào với SĐT này');
  return summary;
}

export async function listCustomerOrders(phone, query) {
  const { page, limit, offset } = parsePagination(query);
  const { items, total } = await model.listByPhone(phone, { limit, offset });
  return { items, meta: buildMeta({ page, limit, total }) };
}
