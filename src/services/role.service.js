// src/services/roleService.js
import Role from '../models/Role.js';
import { TenantUser } from '../models/TenantUser.js';

class RoleService {
  /**
   * Create a custom role for tenant
   */
  async createRole(tenantId, roleData, createdBy) {
    // Check if role name already exists for this tenant
    const existingRole = await Role.findOne({
      tenantId,
      roleName: roleData.roleName
    });

    if (existingRole) {
      throw new Error('Role name already exists for this tenant');
    }

    const role = await Role.create({
      ...roleData,
      tenantId,
      createdBy,
      isSystemRole: false
    });

    return role;
  }

  /**
   * Get all roles for a tenant
   */
  async getTenantRoles(tenantId) {
    const roles = await Role.find({ tenantId, isActive: true })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    return roles;
  }

  /**
   * Get role by ID
   */
  async getRoleById(roleId, tenantId = null) {
    const query = { _id: roleId };
    if (tenantId) query.tenantId = tenantId;

    const role = await Role.findOne(query)
      .populate('createdBy', 'name email');

    return role;
  }

  /**
   * Update role
   */
  async updateRole(roleId, tenantId, updateData) {
    const role = await Role.findOne({ _id: roleId, tenantId });

    if (!role) {
      throw new Error('Role not found');
    }

    if (role.isSystemRole) {
      throw new Error('Cannot update system roles');
    }

    Object.assign(role, updateData);
    await role.save();

    return role;
  }

  /**
   * Delete role
   */
  async deleteRole(roleId, tenantId) {
    const role = await Role.findOne({ _id: roleId, tenantId });

    if (!role) {
      throw new Error('Role not found');
    }

    if (role.isSystemRole) {
      throw new Error('Cannot delete system roles');
    }

    // Check if role is assigned to any users
    const assignedCount = await TenantUser.countDocuments({ roleId });
    if (assignedCount > 0) {
      throw new Error(`Cannot delete role. It is assigned to ${assignedCount} user(s)`);
    }

    await role.deleteOne();
    return role;
  }

  /**
   * Assign role to user
   */
  async assignRole(tenantId, userId, roleId, assignedBy) {
    // Verify role exists and belongs to tenant
    const role = await Role.findOne({ _id: roleId, tenantId });
    if (!role) {
      throw new Error('Role not found or does not belong to this tenant');
    }

    // Check if user already has a role in this tenant
    let tenantUser = await TenantUser.findOne({ userId, tenantId });

    if (tenantUser) {
      // Update existing role
      tenantUser.roleId = roleId;
      await tenantUser.save();
    } else {
      // Create new tenant user relationship
      tenantUser = await TenantUser.create({
        userId,
        tenantId,
        roleId,
        status: 'active',
        invitedBy: assignedBy
      });
    }

    return tenantUser.populate(['userId', 'roleId']);
  }

  /**
   * Remove user from tenant
   */
  async removeUserFromTenant(tenantId, userId) {
    const tenantUser = await TenantUser.findOne({ userId, tenantId });

    if (!tenantUser) {
      throw new Error('User not found in this tenant');
    }

    await tenantUser.deleteOne();
    return tenantUser;
  }

  /**
   * Get all users with their roles in a tenant
   */
  async getTenantUsers(tenantId, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      TenantUser.find({ tenantId })
        .populate('userId', 'name email')
        .populate('roleId', 'roleName displayName permissions')
        .sort({ joinedAt: -1 })
        .skip(skip)
        .limit(limit),
      TenantUser.countDocuments({ tenantId })
    ]);

    return {
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }
}

export default new RoleService();
