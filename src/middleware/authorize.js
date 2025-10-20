// src/middleware/authorize.js
import Role from '../models/Role.js';
import { TenantUser } from '../models/TenantUser.js';

/**
 * Checks if user has required permissions
 * @param {string|string[]} requiredPermissions - Single permission or array of permissions
 * @param {boolean} requireAll - If true, user must have ALL permissions. If false, ANY permission is enough
 */
export const authorize = (requiredPermissions, requireAll = false) => {
  return async (req, res, next) => {
    try {
      // Ensure user is authenticated
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required',
          errors: []
        });
      }

      const permissions = Array.isArray(requiredPermissions) 
        ? requiredPermissions 
        : [requiredPermissions];

      // Super admin has all permissions
      if (req.user.role === 'super_admin') {
        return next();
      }

      // Get user's role and permissions
      let userPermissions = req.permissions || [];

      // If permissions not already loaded, fetch them
      if (userPermissions.length === 0 && req.tenant) {
        const tenantUser = await TenantUser.findOne({
          userId: req.user._id,
          tenantId: req.tenant._id,
          status: 'active'
        }).populate('roleId');

        if (tenantUser && tenantUser.roleId) {
          userPermissions = tenantUser.roleId.permissions || [];
          req.permissions = userPermissions;
          req.userRole = tenantUser.roleId;
        }
      }

      // Check permissions
      const hasPermission = requireAll
        ? permissions.every(p => userPermissions.includes(p))
        : permissions.some(p => userPermissions.includes(p));

      if (!hasPermission) {
        return res.status(403).json({
          success: false,
          message: 'Insufficient permissions',
          errors: [`Required permissions: ${permissions.join(', ')}`]
        });
      }

      next();
    } catch (error) {
      console.error('Authorization error:', error);
      res.status(500).json({
        success: false,
        message: 'Error checking permissions',
        errors: [error.message]
      });
    }
  };
};

/**
 * Checks if user has a specific role
 */
export const requireRole = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required',
          errors: []
        });
      }

      // Check system-level role
      if (allowedRoles.includes(req.user.role)) {
        return next();
      }

      // Check tenant-specific role
      if (req.tenant && req.userRole) {
        if (allowedRoles.includes(req.userRole.roleName)) {
          return next();
        }
      }

      return res.status(403).json({
        success: false,
        message: 'Insufficient role privileges',
        errors: [`Required roles: ${allowedRoles.join(', ')}`]
      });
    } catch (error) {
      console.error('Role check error:', error);
      res.status(500).json({
        success: false,
        message: 'Error checking role',
        errors: [error.message]
      });
    }
  };
};

/**
 * Super admin only middleware
 */
export const requireSuperAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      errors: []
    });
  }

  if (req.user.role !== 'super_admin') {
    return res.status(403).json({
      success: false,
      message: 'Super admin access required',
      errors: []
    });
  }

  next();
};

/**
 * Tenant admin only middleware
 */
export const requireTenantAdmin = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        errors: []
      });
    }

    // Super admin has tenant admin privileges
    if (req.user.role === 'super_admin') {
      return next();
    }

    if (!req.tenant) {
      return res.status(400).json({
        success: false,
        message: 'Tenant context required',
        errors: []
      });
    }

    const tenantUser = await TenantUser.findOne({
      userId: req.user._id,
      tenantId: req.tenant._id,
      status: 'active'
    }).populate('roleId');

    if (!tenantUser || tenantUser.roleId?.roleName !== 'TENANT_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Tenant admin access required',
        errors: []
      });
    }

    req.userRole = tenantUser.roleId;
    req.permissions = tenantUser.roleId.permissions;

    next();
  } catch (error) {
    console.error('Tenant admin check error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking tenant admin status',
      errors: [error.message]
    });
  }
};