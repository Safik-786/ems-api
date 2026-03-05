
// src/routes/brandingRoutes.js
import express from 'express';
import brandingController from '../controllers/branding.controller.js';
import { authenticate } from '../middleware/auth.js';
import { resolveTenant, requireTenant, requireTenantMembership } from '../middleware/tenantResolver.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../validators/validate.js';
import { updateBrandingSchema } from '../validators/tenantValidators.js';

const router = express.Router();

// Public route to get branding (for rendering tenant-specific pages)
router.get(
  '/',
  resolveTenant,
  requireTenant,
  brandingController.getBranding
);

// Protected routes
router.use(authenticate, requireTenant, requireTenantMembership);

// Update branding (Tenant Admin only)
router.put(
  '/',
  authorize('manage_branding'),
  validate(updateBrandingSchema),
  brandingController.updateBranding
);

// Upload logo (requires file upload middleware - multer)
router.post(
  '/logo',
  authorize('manage_branding'),
  // Add multer middleware here: upload.single('logo'),
  brandingController.uploadLogo
);

export default router;
