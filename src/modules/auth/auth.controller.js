import * as service from './auth.service.js';
import { ok } from '../../utils/apiResponse.js';

export function loginCtrl(req, res) {
  const data = service.login(req.body);
  return ok(res, data);
}

export function meCtrl(req, res) {
  return ok(res, { user: req.user });
}
