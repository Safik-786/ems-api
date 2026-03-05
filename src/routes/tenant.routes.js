// src/routes/tenantRoutes.js
import express from 'express';
import tenantController from '../controllers/tenant.controller.js';
import { authenticate } from '../middleware/auth.js'; // Your existing auth middleware
import { requireSuperAdmin, requireTenantAdmin } from '../middleware/authorize.js';
import { resolveTenant, requireTenant } from '../middleware/tenantResolver.js';
// import { validate } from '../validators/validate.js';
import { createTenantSchema, updateTenantSchema } from '../validators/tenantValidators.js';
import { validate } from '../validators/validate.js';

const router = express.Router();

// Super Admin routes
router.post(
  '/',
  authenticate,
  requireSuperAdmin,
  validate(createTenantSchema),
  tenantController.createTenant
);

router.get(
  '/',
  authenticate,
  requireSuperAdmin,
  tenantController.getAllTenants
);

router.get(
  '/:id',
  authenticate,
  requireSuperAdmin,
  tenantController.getTenantById
);

router.put(
  '/:id',
  authenticate,
  requireSuperAdmin,
  validate(updateTenantSchema),
  tenantController.updateTenant
);

router.patch(
  '/:id/suspend',
  authenticate,
  requireSuperAdmin,
  tenantController.suspendTenant
);

router.patch(
  '/:id/activate',
  authenticate,
  requireSuperAdmin,
  tenantController.activateTenant
);

router.delete(
  '/:id',
  authenticate,
  requireSuperAdmin,
  tenantController.deleteTenant
);

router.get(
  '/:id/stats',
  authenticate,
  requireSuperAdmin,
  tenantController.getTenantStats
);

// Current tenant route (for tenant admins)
router.get(
  '/me/current',
  authenticate,
  resolveTenant,
  requireTenant,
  tenantController.getCurrentTenant
);

export default router;
