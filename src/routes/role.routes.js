
// src/routes/roleRoutes.js
import express from 'express';
import roleController from '../controllers/role.controller.js';
import { authenticate } from '../middleware/auth.js';
import { requireTenant, requireTenantMembership } from '../middleware/tenantResolver.js';
import { authorize, requireTenantAdmin } from '../middleware/authorize.js';
import { validate } from '../validators/validate.js';
import { createRoleSchema, updateRoleSchema, assignRoleSchema } from '../validators/roleValidators.js';

const router = express.Router();

// All role routes require tenant context
router.use(authenticate, requireTenant, requireTenantMembership);

// Create custom role (Tenant Admin only)
router.post(
  '/',
  requireTenantAdmin,
  validate(createRoleSchema),
  roleController.createRole
);

// Get all roles for tenant
router.get(
  '/',
  authorize('view_role'),
  roleController.getTenantRoles
);

// Get role by ID
router.get(
  '/:id',
  authorize('view_role'),
  roleController.getRoleById
);

// Update role
router.put(
  '/:id',
  authorize('edit_role'),
  validate(updateRoleSchema),
  roleController.updateRole
);

// Delete role
router.delete(
  '/:id',
  authorize('delete_role'),
  roleController.deleteRole
);

// Assign role to user
router.post(
  '/assign',
  authorize('assign_role'),
  validate(assignRoleSchema),
  roleController.assignRole
);

// Get tenant users with roles
router.get(
  '/users/list',
  authorize('view_user'),
  roleController.getTenantUsers
);

// Remove user from tenant
router.delete(
  '/users/:userId',
  authorize('delete_user'),
  roleController.removeUser
);

export default router;
