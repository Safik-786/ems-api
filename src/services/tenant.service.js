// src/services/tenantService.js
import Tenant from '../models/Tenant.js';
import { TenantUser } from '../models/TenantUser.js';
import Role from '../models/Role.js';
import { Subscription } from '../models/Subscription.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import cacheService from './cache.service.js';

class TenantService {
  /**
   * Create a new tenant
   */
  async createTenant(tenantData, createdBy) {
    // Check if subdomain already exists
    const existingTenant = await Tenant.findOne({ 
      subdomain: tenantData.subdomain 
    });

    if (existingTenant) {
      throw new Error('Subdomain already exists');
    }

    // Create tenant
    const tenant = new Tenant({
      ...tenantData,
      createdBy,
      status: 'pending'
    });

    await tenant.save();

    // Create default tenant admin role if not exists
    let tenantAdminRole = await Role.findOne({
      tenantId: tenant._id,
      roleName: 'TENANT_ADMIN'
    });

    if (!tenantAdminRole) {
      tenantAdminRole = await Role.create({
        tenantId: tenant._id,
        roleName: 'TENANT_ADMIN',
        displayName: 'Tenant Administrator',
        description: 'Full access to tenant resources',
        permissions: [
          'create_user', 'view_user', 'edit_user', 'delete_user',
          'create_exam', 'view_exam', 'edit_exam', 'delete_exam', 'publish_exam',
          'create_question', 'view_question', 'edit_question', 'delete_question',
          'view_results', 'export_results',
          'manage_branding', 'manage_subscription',
          'create_role', 'view_role', 'edit_role', 'delete_role', 'assign_role',
          'manage_settings', 'view_analytics'
        ],
        isSystemRole: false,
        createdBy
      });
    }

    // Assign creator as tenant admin
    await TenantUser.create({
      userId: createdBy,
      tenantId: tenant._id,
      roleId: tenantAdminRole._id,
      status: 'active'
    });

    // If free plan is specified, create subscription
    if (tenantData.subscriptionPlanId) {
      const plan = await SubscriptionPlan.findById(tenantData.subscriptionPlanId);
      if (plan && plan.isFree) {
        await this.createSubscription(tenant._id, plan._id, null, 'free');
        tenant.status = 'active';
        await tenant.save();
      }
    }

    // Cache tenant
    await cacheService.cacheTenant(tenant);

    return tenant;
  }

  /**
   * Get tenant by ID
   */
  async getTenantById(tenantId) {
    const cached = await cacheService.get(`tenant:${tenantId}`);
    if (cached) return cached;

    const tenant = await Tenant.findById(tenantId)
      .populate('subscriptionPlan')
      .populate('createdBy', 'name email');

    if (tenant) {
      await cacheService.cacheTenant(tenant);
    }

    return tenant;
  }

  /**
   * Update tenant
   */
  async updateTenant(tenantId, updateData) {
    const tenant = await Tenant.findByIdAndUpdate(
      tenantId,
      updateData,
      { new: true, runValidators: true }
    );

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    // Invalidate cache
    await cacheService.invalidateTenant(tenantId);

    return tenant;
  }

  /**
   * Suspend tenant
   */
  async suspendTenant(tenantId, reason) {
    const tenant = await Tenant.findByIdAndUpdate(
      tenantId,
      { status: 'suspended' },
      { new: true }
    );

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    // Suspend subscription
    await Subscription.updateMany(
      { tenantId, status: 'active' },
      { status: 'suspended' }
    );

    await cacheService.invalidateTenant(tenantId);

    return tenant;
  }

  /**
   * Activate tenant
   */
  async activateTenant(tenantId) {
    const tenant = await Tenant.findByIdAndUpdate(
      tenantId,
      { status: 'active' },
      { new: true }
    );

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    // Reactivate subscription
    await Subscription.updateOne(
      { tenantId, status: 'suspended' },
      { status: 'active' }
    );

    await cacheService.invalidateTenant(tenantId);

    return tenant;
  }

  /**
   * Get all tenants with pagination
   */
  async getAllTenants(page = 1, limit = 10, filters = {}) {
    const skip = (page - 1) * limit;
    const query = {};

    if (filters.status) query.status = filters.status;
    if (filters.search) {
      query.$or = [
        { name: { $regex: filters.search, $options: 'i' } },
        { subdomain: { $regex: filters.search, $options: 'i' } },
        { contactEmail: { $regex: filters.search, $options: 'i' } }
      ];
    }

    const [tenants, total] = await Promise.all([
      Tenant.find(query)
        .populate('subscriptionPlan', 'name displayName')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Tenant.countDocuments(query)
    ]);

    return {
      tenants,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get tenant statistics
   */
  async getTenantStats(tenantId) {
    const [userCount, subscription] = await Promise.all([
      TenantUser.countDocuments({ tenantId, status: 'active' }),
      Subscription.findOne({ tenantId, status: 'active' })
        .populate('planId')
    ]);

    return {
      users: {
        count: userCount,
        limit: subscription?.planId?.features?.maxUsers || 0
      },
      exams: {
        count: subscription?.usage?.exams || 0,
        limit: subscription?.planId?.features?.maxExams || 0
      },
      storage: {
        used: subscription?.usage?.storage || 0,
        limit: subscription?.planId?.features?.storageLimit || 0
      },
      subscription: subscription ? {
        plan: subscription.planId.displayName,
        status: subscription.status,
        endDate: subscription.endDate
      } : null
    };
  }

  /**
   * Delete tenant (soft delete by suspending)
   */
  async deleteTenant(tenantId) {
    return await this.suspendTenant(tenantId, 'Deleted by admin');
  }

  /**
   * Create subscription for tenant
   */
  async createSubscription(tenantId, planId, userId = null, paymentMethod = 'free') {
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) {
      throw new Error('Subscription plan not found');
    }

    // Calculate end date
    const startDate = new Date();
    const endDate = new Date(startDate);
    
    switch (plan.duration.unit) {
      case 'day':
        endDate.setDate(endDate.getDate() + plan.duration.value);
        break;
      case 'month':
        endDate.setMonth(endDate.getMonth() + plan.duration.value);
        break;
      case 'year':
        endDate.setFullYear(endDate.getFullYear() + plan.duration.value);
        break;
    }

    const subscription = await Subscription.create({
      tenantId: userId ? null : tenantId,
      userId: userId,
      planId,
      startDate,
      endDate,
      status: 'active',
      paymentDetails: {
        method: paymentMethod,
        amount: plan.price.amount,
        currency: plan.price.currency,
        paidAt: plan.isFree ? new Date() : null
      }
    });

    // Update tenant
    await Tenant.findByIdAndUpdate(tenantId, {
      subscriptionPlan: planId,
      'settings.maxUsers': plan.features.maxUsers,
      'settings.maxExams': plan.features.maxExams,
      'settings.storageLimit': plan.features.storageLimit
    });

    await cacheService.invalidateTenant(tenantId);

    return subscription;
  }
}

export default new TenantService();