import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authRequired } from '../../middleware/auth.js';
import { loginSchema } from './auth.schema.js';
import { loginCtrl, meCtrl } from './auth.controller.js';

const router = Router();
router.post('/login', validate({ body: loginSchema }), loginCtrl);
router.get('/me', authRequired, meCtrl);
export default router;
