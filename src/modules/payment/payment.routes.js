import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authRequired, adminOnly } from '../../middleware/auth.js';
import { idParam } from './payment.schema.js';

const router = Router();
// DELETE /payments/:id (admin)
import { removeCtrl } from './payment.controller.js';
router.delete('/:id', authRequired, adminOnly, validate({ params: idParam }), removeCtrl);
export default router;
