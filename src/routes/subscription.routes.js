
// src/routes/subscriptionRoutes.js
import express from 'express';
import subscriptionController from '../controllers/subscriptionController.js';
import { authenticate } from '../middleware/auth.js';
import { requireSuperAdmin, requireTenantAdmin } from '../middleware/authorize.js';
import { resolveTenant, requireTenant } from '../middleware/tenantResolver.js';
import { validate } from '../validators/validate.js';
import { 
  createSubscriptionPlanSchema, 
  createSubscriptionSchema,
  updateSubscriptionSchema 
} from '../validators/subscriptionValidators.js';

const router = express.Router();

// Public route - get all plans
router.get('/plans', subscriptionController.getPlans);

// Protected routes
router.use(authenticate);

// User subscription (free tier) - for normal users after login
router.post(
  '/user/subscribe',
  validate(createSubscriptionSchema),
  subscriptionController.subscribeUser
);

// Create subscription plan (Super Admin only)
router.post(
  '/plans',
  requireSuperAdmin,
  validate(createSubscriptionPlanSchema),
  subscriptionController.createPlan
);

// Tenant subscription routes (Super Admin or Tenant Admin)
router.post(
  '/tenant/:tenantId/subscribe',
  requireSuperAdmin,
  validate(createSubscriptionSchema),
  subscriptionController.subscribeTenant
);

router.get(
  '/tenant/:tenantId',
  subscriptionController.getTenantSubscription
);

router.post(
  '/:subscriptionId/renew',
  subscriptionController.renewSubscription
);

router.patch(
  '/:subscriptionId/cancel',
  validate(updateSubscriptionSchema),
  subscriptionController.cancelSubscription
);

router.get(
  '/:subscriptionId/usage',
  subscriptionController.getUsageStats
);

export default router;
