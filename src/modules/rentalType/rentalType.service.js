import * as model from './rentalType.model.js';
import { NotFound, Conflict } from '../../utils/httpErrors.js';

export const list = () => model.listAll();

export async function get(id) {
  const x = await model.findById(id);
  if (!x) throw NotFound('Rental type not found');
  return x;
}

export async function create(body) {
  if (await model.findByName(body.name)) throw Conflict('name đã tồn tại');
  return model.insert(body);
}

export async function update(id, body) {
  if (body.name) {
    const exist = await model.findByName(body.name);
    if (exist && exist.id !== Number(id)) throw Conflict('name đã tồn tại');
  }
  const updated = await model.update(id, body);
  if (!updated) throw NotFound('Rental type not found');
  return updated;
}

export async function remove(id) {
  const ok = await model.remove(id);
  if (!ok) throw NotFound('Rental type not found');
}
