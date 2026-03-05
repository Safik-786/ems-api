
// src/controllers/roleController.js
import roleService from '../services/role.service.js';

class RoleController {
  /**
   * Create new role
   */
  async createRole(req, res) {
    try {
      const role = await roleService.createRole(
        req.tenant._id,
        req.body,
        req.user._id
      );

      res.status(201).json({
        success: true,
        message: 'Role created successfully',
        data: { role }
      });
    } catch (error) {
      console.error('Create role error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to create role',
        errors: [error.message]
      });
    }
  }

  /**
   * Get all roles for tenant
   */
  async getTenantRoles(req, res) {
    try {
      const roles = await roleService.getTenantRoles(req.tenant._id);

      res.status(200).json({
        success: true,
        message: 'Roles retrieved successfully',
        data: { roles }
      });
    } catch (error) {
      console.error('Get roles error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve roles',
        errors: [error.message]
      });
    }
  }

  /**
   * Get role by ID
   */
  async getRoleById(req, res) {
    try {
      const role = await roleService.getRoleById(
        req.params.id,
        req.tenant._id
      );

      if (!role) {
        return res.status(404).json({
          success: false,
          message: 'Role not found',
          errors: []
        });
      }

      res.status(200).json({
        success: true,
        message: 'Role retrieved successfully',
        data: { role }
      });
    } catch (error) {
      console.error('Get role error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve role',
        errors: [error.message]
      });
    }
  }

  /**
   * Update role
   */
  async updateRole(req, res) {
    try {
      const role = await roleService.updateRole(
        req.params.id,
        req.tenant._id,
        req.body
      );

      res.status(200).json({
        success: true,
        message: 'Role updated successfully',
        data: { role }
      });
    } catch (error) {
      console.error('Update role error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to update role',
        errors: [error.message]
      });
    }
  }

  /**
   * Delete role
   */
  async deleteRole(req, res) {
    try {
      const role = await roleService.deleteRole(
        req.params.id,
        req.tenant._id
      );

      res.status(200).json({
        success: true,
        message: 'Role deleted successfully',
        data: { role }
      });
    } catch (error) {
      console.error('Delete role error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to delete role',
        errors: [error.message]
      });
    }
  }

  /**
   * Assign role to user
   */
  async assignRole(req, res) {
    try {
      const tenantUser = await roleService.assignRole(
        req.tenant._id,
        req.body.userId,
        req.body.roleId,
        req.user._id
      );

      res.status(200).json({
        success: true,
        message: 'Role assigned successfully',
        data: { tenantUser }
      });
    } catch (error) {
      console.error('Assign role error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to assign role',
        errors: [error.message]
      });
    }
  }

  /**
   * Get tenant users with roles
   */
  async getTenantUsers(req, res) {
    try {
      const { page = 1, limit = 10 } = req.query;
      
      const result = await roleService.getTenantUsers(
        req.tenant._id,
        parseInt(page),
        parseInt(limit)
      );

      res.status(200).json({
        success: true,
        message: 'Tenant users retrieved successfully',
        data: result
      });
    } catch (error) {
      console.error('Get tenant users error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve tenant users',
        errors: [error.message]
      });
    }
  }

  /**
   * Remove user from tenant
   */
  async removeUser(req, res) {
    try {
      await roleService.removeUserFromTenant(
        req.tenant._id,
        req.params.userId
      );

      res.status(200).json({
        success: true,
        message: 'User removed from tenant successfully',
        data: {}
      });
    } catch (error) {
      console.error('Remove user error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to remove user',
        errors: [error.message]
      });
    }
  }
}

export default new RoleController();