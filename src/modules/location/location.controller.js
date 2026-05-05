import * as service from './location.service.js';
import { ok, created } from '../../utils/apiResponse.js';

export async function listCtrl(req, res) {
  const { items, meta } = await service.list(req.query);
  return ok(res, items, meta);
}

export async function getCtrl(req, res) {
  const item = await service.get(req.params.id);
  return ok(res, item);
}

export async function createCtrl(req, res) {
  const item = await service.create(req.body);
  return created(res, item);
}

export async function updateCtrl(req, res) {
  const item = await service.update(req.params.id, req.body);
  return ok(res, item);
}

export async function removeCtrl(req, res) {
  await service.remove(req.params.id);
  return ok(res, { deleted: true });
}
