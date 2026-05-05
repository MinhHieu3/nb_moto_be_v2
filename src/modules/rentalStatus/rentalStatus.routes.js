import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authRequired, adminOnly } from '../../middleware/auth.js';
import { idParam, createBody, updateBody } from './rentalStatus.schema.js';
import { listCtrl, getCtrl, createCtrl, updateCtrl, removeCtrl } from './rentalStatus.controller.js';

const router = Router();
router.get('/', listCtrl);
router.get('/:id', validate({ params: idParam }), getCtrl);
router.post('/',   authRequired, adminOnly, validate({ body: createBody }), createCtrl);
router.put('/:id', authRequired, adminOnly, validate({ params: idParam, body: updateBody }), updateCtrl);
router.delete('/:id', authRequired, adminOnly, validate({ params: idParam }), removeCtrl);
export default router;
