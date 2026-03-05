// src/controllers/tenantController.js
import tenantService from '../services/tenant.service.js';

class TenantController {
  /**
   * Create new tenant (Super Admin only)
   * POST /api/tenants
   */
  async createTenant(req, res) {
    try {
      const tenant = await tenantService.createTenant(
        req.body,
        req.user._id
      );

      res.status(201).json({
        success: true,
        message: 'Tenant created successfully',
        data: { tenant }
      });
    } catch (error) {
      console.error('Create tenant error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to create tenant',
        errors: [error.message]
      });
    }
  }

  /**
   * Get all tenants with filters and pagination
   * GET /api/tenants?page=1&limit=10&status=active&search=school
   */
  async getAllTenants(req, res) {
    try {
      const { page = 1, limit = 10, status, search } = req.query;
      
      const result = await tenantService.getAllTenants(
        parseInt(page),
        parseInt(limit),
        { status, search }
      );

      res.status(200).json({
        success: true,
        message: 'Tenants retrieved successfully',
        data: result
      });
    } catch (error) {
      console.error('Get tenants error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve tenants',
        errors: [error.message]
      });
    }
  }

  /**
   * Get tenant by ID
   * GET /api/tenants/:id
   */
  async getTenantById(req, res) {
    try {
      const tenant = await tenantService.getTenantById(req.params.id);

      if (!tenant) {
        return res.status(404).json({
          success: false,
          message: 'Tenant not found',
          errors: []
        });
      }

      res.status(200).json({
        success: true,
        message: 'Tenant retrieved successfully',
        data: { tenant }
      });
    } catch (error) {
      console.error('Get tenant error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve tenant',
        errors: [error.message]
      });
    }
  }

  /**
   * Update tenant
   * PUT /api/tenants/:id
   */
  async updateTenant(req, res) {
    try {
      const tenant = await tenantService.updateTenant(
        req.params.id,
        req.body
      );

      res.status(200).json({
        success: true,
        message: 'Tenant updated successfully',
        data: { tenant }
      });
    } catch (error) {
      console.error('Update tenant error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to update tenant',
        errors: [error.message]
      });
    }
  }

  /**
   * Suspend tenant
   * PATCH /api/tenants/:id/suspend
   */
  async suspendTenant(req, res) {
    try {
      const tenant = await tenantService.suspendTenant(
        req.params.id,
        req.body.reason
      );

      res.status(200).json({
        success: true,
        message: 'Tenant suspended successfully',
        data: { tenant }
      });
    } catch (error) {
      console.error('Suspend tenant error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to suspend tenant',
        errors: [error.message]
      });
    }
  }

  /**
   * Activate tenant
   * PATCH /api/tenants/:id/activate
   */
  async activateTenant(req, res) {
    try {
      const tenant = await tenantService.activateTenant(req.params.id);

      res.status(200).json({
        success: true,
        message: 'Tenant activated successfully',
        data: { tenant }
      });
    } catch (error) {
      console.error('Activate tenant error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to activate tenant',
        errors: [error.message]
      });
    }
  }

  /**
   * Delete tenant (soft delete)
   * DELETE /api/tenants/:id
   */
  async deleteTenant(req, res) {
    try {
      const tenant = await tenantService.deleteTenant(req.params.id);

      res.status(200).json({
        success: true,
        message: 'Tenant deleted successfully',
        data: { tenant }
      });
    } catch (error) {
      console.error('Delete tenant error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to delete tenant',
        errors: [error.message]
      });
    }
  }

  /**
   * Get tenant statistics
   * GET /api/tenants/:id/stats
   */
  async getTenantStats(req, res) {
    try {
      const stats = await tenantService.getTenantStats(req.params.id);

      res.status(200).json({
        success: true,
        message: 'Tenant statistics retrieved successfully',
        data: stats
      });
    } catch (error) {
      console.error('Get tenant stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve tenant statistics',
        errors: [error.message]
      });
    }
  }

  /**
   * Get current tenant (from context)
   * GET /api/tenants/me/current
   */
  async getCurrentTenant(req, res) {
    try {
      if (!req.tenant) {
        return res.status(404).json({
          success: false,
          message: 'No tenant context found',
          errors: []
        });
      }

      res.status(200).json({
        success: true,
        message: 'Current tenant retrieved successfully',
        data: { tenant: req.tenant }
      });
    } catch (error) {
      console.error('Get current tenant error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve current tenant',
        errors: [error.message]
      });
    }
  }
}

export default new TenantController();