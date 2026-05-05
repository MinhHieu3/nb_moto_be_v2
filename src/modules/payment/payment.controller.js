import * as service from './payment.service.js';
import { ok, created } from '../../utils/apiResponse.js';

export async function listForOrderCtrl(req, res) {
  const items = await service.listForOrder(req.params.id);
  return ok(res, items);
}

export async function createForOrderCtrl(req, res) {
  const item = await service.createForOrder(req.params.id, req.body, req.user?.username);
  return created(res, item);
}

export async function removeCtrl(req, res) {
  await service.remove(req.params.id);
  return ok(res, { deleted: true });
}
