import * as service from './order.service.js';
import { ok, created } from '../../utils/apiResponse.js';

export async function listCtrl(req, res) {
  const { items, meta } = await service.list(req.query);
  return ok(res, items, meta);
}

export async function getCtrl(req, res)         { return ok(res, await service.get(req.params.id)); }

export async function createCtrl(req, res)      {
  return created(res, await service.create(req.body, req.user?.username));
}

export async function updateCtrl(req, res)      { return ok(res, await service.update(req.params.id, req.body)); }
export async function checkOutCtrl(req, res)    { return ok(res, await service.checkOut(req.params.id, req.body)); }
export async function checkInCtrl(req, res)     { return ok(res, await service.checkIn(req.params.id, req.body)); }
export async function cancelCtrl(req, res)      { return ok(res, await service.cancel(req.params.id, req.body, req.user?.username)); }
export async function changeProductCtrl(req, res){ return ok(res, await service.changeProduct(req.params.id, req.body)); }
export async function removeCtrl(req, res)      { await service.remove(req.params.id); return ok(res, { deleted: true }); }
