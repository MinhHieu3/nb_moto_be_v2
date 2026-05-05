import * as model from './location.model.js';
import { NotFound } from '../../utils/httpErrors.js';
import { parsePagination, buildMeta } from '../../utils/pagination.js';

export async function list(query) {
  const { page, limit, offset } = parsePagination(query);
  const { items, total } = await model.list({ q: query.q, active: query.active, limit, offset });
  return { items, meta: buildMeta({ page, limit, total }) };
}

export async function get(id) {
  const item = await model.findById(id);
  if (!item) throw NotFound('Location not found');
  return item;
}

export async function create(body) {
  return model.insert({ ...body, isActive: body.isActive ?? true });
}

export async function update(id, body) {
  const item = await model.update(id, body);
  if (!item) throw NotFound('Location not found');
  return item;
}

export async function remove(id) {
  const ok = await model.remove(id);
  if (!ok) throw NotFound('Location not found');
}
