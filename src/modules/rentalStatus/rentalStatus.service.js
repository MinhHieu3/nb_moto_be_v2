import * as model from './rentalStatus.model.js';
import { NotFound, Conflict } from '../../utils/httpErrors.js';

export const list = () => model.listAll();

export async function get(id) {
  const x = await model.findById(id);
  if (!x) throw NotFound('Rental status not found');
  return x;
}

export async function create(body) {
  if (await model.findByStatus(body.status)) throw Conflict('status đã tồn tại');
  return model.insert(body);
}

export async function update(id, body) {
  if (body.status) {
    const exist = await model.findByStatus(body.status);
    if (exist && exist.id !== Number(id)) throw Conflict('status đã tồn tại');
  }
  const updated = await model.update(id, body);
  if (!updated) throw NotFound('Rental status not found');
  return updated;
}

export async function remove(id) {
  const ok = await model.remove(id);
  if (!ok) throw NotFound('Rental status not found');
}
