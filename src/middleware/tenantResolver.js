// src/middleware/tenantResolver.js
import Tenant from '../models/Tenant.js';
import { TenantUser } from '../models/TenantUser.js';
import redisClient from '../config/redis.js';

/**
 * Resolves tenant context from:
 * 1. Subdomain (tenant.yourdomain.com)
 * 2. Custom domain
 * 3. User's tenantId (for logged-in users)
 * 4. X-Tenant-ID header
 */
export const resolveTenant = async (req, res, next) => {
  try {
    let tenant = null;
    let source = null;

    // 1. Check for X-Tenant-ID header (useful for API calls)
    const tenantHeader = req.headers['x-tenant-id'];
    if (tenantHeader) {
      tenant = await getTenantFromCache(tenantHeader);
      if (!tenant) {
        tenant = await Tenant.findById(tenantHeader);
        if (tenant) {
          await cacheTenant(tenant);
          source = 'header';
        }
      } else {
        source = 'header-cache';
      }
    }

    // 2. Check subdomain
    if (!tenant) {
      const host = req.hostname || req.headers.host?.split(':')[0];
      const parts = host.split('.');
      
      // Extract subdomain (e.g., tenant.yourdomain.com -> tenant)
      if (parts.length >= 3) {
        const subdomain = parts[0];
        const cacheKey = `tenant:subdomain:${subdomain}`;
        
        const cached = await redisClient.get(cacheKey);
        if (cached) {
          tenant = JSON.parse(cached);
          source = 'subdomain-cache';
        } else {
          tenant = await Tenant.findOne({ subdomain }).lean();
          if (tenant) {
            await redisClient.setex(cacheKey, 3600, JSON.stringify(tenant));
            source = 'subdomain';
          }
        }
      }

      // 3. Check custom domain
      if (!tenant && host) {
        const cacheKey = `tenant:domain:${host}`;
        const cached = await redisClient.get(cacheKey);
        
        if (cached) {
          tenant = JSON.parse(cached);
          source = 'domain-cache';
        } else {
          tenant = await Tenant.findOne({ customDomain: host }).lean();
          if (tenant) {
            await redisClient.setex(cacheKey, 3600, JSON.stringify(tenant));
            source = 'domain';
          }
        }
      }
    }

    // 4. Check user's tenant (if authenticated)
    if (!tenant && req.user) {
      const tenantUser = await TenantUser.findOne({ 
        userId: req.user._id,
        status: 'active'
      }).populate('tenantId');

      if (tenantUser && tenantUser.tenantId) {
        tenant = tenantUser.tenantId;
        source = 'user-tenant';
      }
    }

    // Attach tenant to request
    if (tenant) {
      req.tenant = tenant;
      req.tenantSource = source;
    }

    next();
  } catch (error) {
    console.error('Tenant resolution error:', error);
    next();
  }
};

/**
 * Requires tenant context - fails if no tenant found
 */
export const requireTenant = (req, res, next) => {
  if (!req.tenant) {
    return res.status(400).json({
      success: false,
      message: 'Tenant context is required but not found',
      errors: ['Please specify tenant via subdomain, custom domain, or X-Tenant-ID header']
    });
  }

  // Check if tenant is active
  if (req.tenant.status !== 'active') {
    return res.status(403).json({
      success: false,
      message: 'This tenant account is not active',
      errors: [`Tenant status: ${req.tenant.status}`]
    });
  }

  next();
};

/**
 * Ensures user belongs to the current tenant
 */
export const requireTenantMembership = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        errors: []
      });
    }

    if (!req.tenant) {
      return res.status(400).json({
        success: false,
        message: 'Tenant context required',
        errors: []
      });
    }

    // Check if user is super admin
    if (req.user.role === 'super_admin') {
      return next();
    }

    // Check tenant membership
    const tenantUser = await TenantUser.findOne({
      userId: req.user._id,
      tenantId: req.tenant._id,
      status: 'active'
    }).populate('roleId');

    if (!tenantUser) {
      return res.status(403).json({
        success: false,
        message: 'You do not have access to this tenant',
        errors: []
      });
    }

    // Attach role and permissions to request
    req.userRole = tenantUser.roleId;
    req.permissions = tenantUser.roleId?.permissions || [];

    next();
  } catch (error) {
    console.error('Tenant membership check error:', error);
    res.status(500).json({
      success: false,
      message: 'Error verifying tenant membership',
      errors: [error.message]
    });
  }
};

// Helper functions
async function getTenantFromCache(tenantId) {
  try {
    const cached = await redisClient.get(`tenant:${tenantId}`);
    return cached ? JSON.parse(cached) : null;
  } catch (error) {
    console.error('Redis get error:', error);
    return null;
  }
}

async function cacheTenant(tenant) {
  try {
    await redisClient.setex(
      `tenant:${tenant._id}`,
      3600,
      JSON.stringify(tenant)
    );
  } catch (error) {
    console.error('Redis set error:', error);
  }
}