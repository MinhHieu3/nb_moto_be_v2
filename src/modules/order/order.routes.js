import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authRequired, adminOnly } from '../../middleware/auth.js';
import {
  idParam, listQuery, createBody, updateBody,
  checkOutBody, checkInBody, cancelBody, changeProductBody,
} from './order.schema.js';
import {
  listCtrl, getCtrl, createCtrl, updateCtrl,
  checkOutCtrl, checkInCtrl, cancelCtrl, changeProductCtrl, removeCtrl,
} from './order.controller.js';
import {
  listForOrderCtrl, createForOrderCtrl,
} from '../payment/payment.controller.js';
import { createBody as paymentCreateBody, orderIdParam } from '../payment/payment.schema.js';

const router = Router();

router.get('/',    authRequired, validate({ query: listQuery }), listCtrl);
router.get('/:id', authRequired, validate({ params: idParam }), getCtrl);
router.post('/',   authRequired, validate({ body: createBody }), createCtrl);
router.put('/:id', authRequired, validate({ params: idParam, body: updateBody }), updateCtrl);
router.delete('/:id', authRequired, adminOnly, validate({ params: idParam }), removeCtrl);

router.post('/:id/check-out',      authRequired, validate({ params: idParam, body: checkOutBody }), checkOutCtrl);
router.post('/:id/check-in',       authRequired, validate({ params: idParam, body: checkInBody }), checkInCtrl);
router.post('/:id/cancel',         authRequired, validate({ params: idParam, body: cancelBody }), cancelCtrl);
router.post('/:id/change-product', authRequired, adminOnly, validate({ params: idParam, body: changeProductBody }), changeProductCtrl);

// Nested payment routes under order
router.get('/:id/payments',  authRequired, validate({ params: orderIdParam }), listForOrderCtrl);
router.post('/:id/payments', authRequired, validate({ params: orderIdParam, body: paymentCreateBody }), createForOrderCtrl);

export default router;
