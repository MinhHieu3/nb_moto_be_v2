import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { authRequired } from '../../middleware/auth.js';
import * as orderService from '../order/order.service.js';
import { ok } from '../../utils/apiResponse.js';

const phoneParam = z.object({ phone: z.string().min(1) });
const phonePagedQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

const router = Router();

router.get('/by-phone/:phone',
  authRequired,
  validate({ params: phoneParam }),
  async (req, res) => {
    const data = await orderService.getCustomerSummary(req.params.phone);
    return ok(res, data);
  });

router.get('/by-phone/:phone/orders',
  authRequired,
  validate({ params: phoneParam, query: phonePagedQuery }),
  async (req, res) => {
    const { items, meta } = await orderService.listCustomerOrders(req.params.phone, req.query);
    return ok(res, items, meta);
  });

export default router;
