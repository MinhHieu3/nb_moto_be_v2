import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env, findUser } from '../../config/env.js';
import { Unauthorized } from '../../utils/httpErrors.js';

function safeEqual(a, b) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export function login({ username, password }) {
  const user = findUser(username);
  if (!user || !safeEqual(user.password, password)) throw Unauthorized('Sai username hoặc mật khẩu');

  const token = jwt.sign(
    { sub: user.username, role: user.role, fullName: user.fullName },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN },
  );

  return {
    token,
    user: { username: user.username, fullName: user.fullName, role: user.role },
  };
}
