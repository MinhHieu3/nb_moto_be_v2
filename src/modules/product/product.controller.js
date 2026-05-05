import * as service from './product.service.js';
import { ok, created } from '../../utils/apiResponse.js';

export async function listCtrl(req, res) {
  const { items, meta } = await service.list(req.query);
  return ok(res, items, meta);
}

export async function getCtrl(req, res)    { return ok(res, await service.get(req.params.id)); }
export async function createCtrl(req, res) { return created(res, await service.create(req.body)); }
export async function updateCtrl(req, res) { return ok(res, await service.update(req.params.id, req.body)); }
export async function removeCtrl(req, res) { await service.remove(req.params.id); return ok(res, { deleted: true }); }
