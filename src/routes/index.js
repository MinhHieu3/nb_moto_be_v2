import { Router } from 'express';
import authRoutes         from '../modules/auth/auth.routes.js';
import locationRoutes     from '../modules/location/location.routes.js';
import rentalStatusRoutes from '../modules/rentalStatus/rentalStatus.routes.js';
import rentalTypeRoutes   from '../modules/rentalType/rentalType.routes.js';
import productRoutes      from '../modules/product/product.routes.js';
import orderRoutes        from '../modules/order/order.routes.js';
import paymentRoutes      from '../modules/payment/payment.routes.js';
import customerRoutes     from '../modules/customer/customer.routes.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));

router.use('/auth',             authRoutes);
router.use('/locations',        locationRoutes);
router.use('/rental-statuses',  rentalStatusRoutes);
router.use('/rental-types',     rentalTypeRoutes);
router.use('/products',         productRoutes);
router.use('/orders',           orderRoutes);
router.use('/payments',         paymentRoutes);
router.use('/customers',        customerRoutes);

export default router;
