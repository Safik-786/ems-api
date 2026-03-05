
// src/routes/index.js - Main route aggregator
import express from 'express';
import tenantRoutes from './tenant.routes.js';
import roleRoutes from './role.routes.js';
import brandingRoutes from './branding.routes.js';
import subscriptionRoutes from './subscription.routes.js';
import authRoutes from './auth.routes.js';
import paymentRoutes from './payment.routes.js'
const router = express.Router();

router.use('/tenants', tenantRoutes);
router.use('/roles', roleRoutes);
router.use('/branding', brandingRoutes);
router.use('/subscriptions', subscriptionRoutes);
router.use('/auth', authRoutes);
router.use('/payments', paymentRoutes);


export default router;