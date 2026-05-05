import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Unauthorized, Forbidden } from '../utils/httpErrors.js';

export function authRequired(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw Unauthorized('Missing bearer token');
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = { username: payload.sub, role: payload.role, fullName: payload.fullName };
    return next();
  } catch {
    throw Unauthorized('Invalid or expired token');
  }
}

export function adminOnly(req, _res, next) {
  if (!req.user) throw Unauthorized();
  if (req.user.role !== 'ADMIN') throw Forbidden('Admin only');
  return next();
}
