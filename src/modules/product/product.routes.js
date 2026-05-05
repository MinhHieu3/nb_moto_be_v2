import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authRequired, adminOnly } from '../../middleware/auth.js';
import { idParam, listQuery, createBody, updateBody } from './product.schema.js';
import { listCtrl, getCtrl, createCtrl, updateCtrl, removeCtrl } from './product.controller.js';

const router = Router();
router.get('/',    validate({ query: listQuery }), listCtrl);
router.get('/:id', validate({ params: idParam }), getCtrl);
router.post('/',   authRequired, validate({ body: createBody }), createCtrl);
router.put('/:id', authRequired, validate({ params: idParam, body: updateBody }), updateCtrl);
router.delete('/:id', authRequired, adminOnly, validate({ params: idParam }), removeCtrl);
export default router;
