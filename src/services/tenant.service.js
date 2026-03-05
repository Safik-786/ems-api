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

  async getTenantFormData(planId) {
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) {
      throw new Error('Plan not found');
    }

    const formData = {
      plan: {
        _id: plan._id,
        name: plan.name,
        displayName: plan.displayName,
        price: plan.price,
        features: plan.features
      },
      // Only generate subdomain suggestions for Enterprise plan
      suggestions: plan.features.customDomain ?
        await this.generateSubdomainSuggestions() : [],
      features: plan.features,
      formConfig: this.getFormConfig(plan)
    };

    return formData;
  }

  /**
   * Get form configuration based on plan features
   */
  getFormConfig(plan) {
    const baseConfig = {
      requiresSubdomain: plan.features.customDomain,
      showBrandingOptions: plan.features.customBranding,
      showAdvancedSettings: plan.tierLevel >= 2, // Professional and above
      allowedFields: this.getAllowedFields(plan)
    };

    return baseConfig;
  }

  /**
   * Determine which fields are allowed for this plan
   */
  getAllowedFields(plan) {
    const baseFields = ['name', 'contactEmail', 'logoUrl', 'themeColor'];

    if (plan.features.customDomain) {
      baseFields.push('subdomain', 'customDomain');
    }

    if (plan.features.customBranding) {
      baseFields.push('brandingOptions');
    }

    return baseFields;
  }

  /**
   * Generate subdomain suggestions ONLY for Enterprise plans
   */
  async generateSubdomainSuggestions(baseName = '') {
    // This should only be called for Enterprise plans
    const suggestions = [];
    const cleanName = baseName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    if (cleanName) {
      // Check if base name is available
      const existing = await Tenant.findOne({ subdomain: cleanName });
      if (!existing) {
        suggestions.push(cleanName);
      }

      // Add variations for Enterprise customers
      for (let i = 1; i <= 5; i++) {
        const variation = `${cleanName}-${i}`;
        const exists = await Tenant.findOne({ subdomain: variation });
        if (!exists) {
          suggestions.push(variation);
        }
      }
    }

    // Add professional suggestions for Enterprise
    const professionalWords = ['corporate', 'enterprise', 'business', 'global', 'international'];
    for (let i = 0; i < 3; i++) {
      const randomSuggestion = `${professionalWords[Math.floor(Math.random() * professionalWords.length)]}-${Math.random().toString(36).substring(2, 6)}`;
      const exists = await Tenant.findOne({ subdomain: randomSuggestion });
      if (!exists) {
        suggestions.push(randomSuggestion);
      }
    }

    return suggestions.slice(0, 5);
  }

  /**
   * Validate tenant data based on plan restrictions
   */
  validateTenantData(tenantData, plan) {
    const errors = [];

    // Subdomain is required only for Enterprise plans
    if (plan.features.customDomain && !tenantData.subdomain) {
      errors.push('Subdomain is required for Enterprise plan');
    }

    // Subdomain should not be provided for non-Enterprise plans
    if (!plan.features.customDomain && tenantData.subdomain) {
      errors.push('Subdomain feature is not available for this plan');
    }

    // Custom domain validation for Enterprise
    if (tenantData.customDomain && !plan.features.customDomain) {
      errors.push('Custom domain feature is not available for this plan');
    }

    if (errors.length > 0) {
      throw new Error(errors.join(', '));
    }
  }

  /**
   * Create tenant with subscription after payment
   */
  async createTenantWithSubscription(tenantData, planId, paymentDetails) {
    const session = await mongoose.startSession();

    try {
      session.startTransaction();

      // Get plan to validate features
      const plan = await SubscriptionPlan.findById(planId).session(session);
      if (!plan) {
        throw new Error('Subscription plan not found');
      }

      // Validate tenant data against plan features
      this.validateTenantData(tenantData, plan);

      // 1. Create tenant with plan-specific settings
      const tenantPayload = {
        name: tenantData.name,
        contactEmail: tenantData.contactEmail,
        logoUrl: tenantData.logoUrl,
        themeColor: tenantData.themeColor,
        status: 'active',
        createdBy: tenantData.createdBy || null,
        settings: {
          maxUsers: plan.features.maxUsers,
          maxExams: plan.features.maxExams,
          storageLimit: plan.features.storageLimit
        }
      };

      // Only add subdomain for Enterprise plans
      if (plan.features.customDomain && tenantData.subdomain) {
        tenantPayload.subdomain = tenantData.subdomain;

        // Check subdomain availability
        const existing = await Tenant.findOne({
          subdomain: tenantData.subdomain
        }).session(session);

        if (existing) {
          throw new Error('Subdomain is already taken');
        }
      } else {
        // For non-Enterprise plans, generate a system subdomain
        tenantPayload.subdomain = await this.generateSystemSubdomain(tenantData.name);
      }

      const tenant = await Tenant.create([tenantPayload], { session });
      if (!tenant || tenant.length === 0) {
        throw new Error('Failed to create tenant');
      }

      const newTenant = tenant[0];

      // 2. Create subscription (rest of the method remains similar...)
      const startDate = new Date();
      const endDate = this.calculateEndDate(startDate, plan.duration);

      const subscription = await Subscription.create([{
        tenantId: newTenant._id,
        planId: planId,
        startDate,
        endDate,
        status: 'active',
        autoRenew: paymentDetails.autoRenew || false,
        paymentDetails: {
          method: paymentDetails.method,
          transactionId: paymentDetails.transactionId,
          amount: plan.price.amount,
          currency: plan.price.currency,
          paidAt: paymentDetails.paidAt
        }
      }], { session });

      // 3. Update tenant with subscription plan
      await Tenant.findByIdAndUpdate(
        newTenant._id,
        { subscriptionPlan: planId },
        { session }
      );

      // 4. Create/link admin user (existing logic...)
      let adminUser;
      if (tenantData.createdBy) {
        adminUser = await User.findById(tenantData.createdBy).session(session);
      } else {
        const password = this.generateRandomPassword();
        adminUser = await User.create([{
          firstName: tenantData.adminFirstName,
          lastName: tenantData.adminLastName,
          email: tenantData.contactEmail,
          password: password,
          role: 'admin',
          accountStatus: 'active',
          isEmailVerified: true
        }], { session });

        adminUser = adminUser[0];

        // Send credentials email
        await emailService.sendTenantCredentials({
          email: adminUser.email,
          firstName: adminUser.firstName,
          tenantName: newTenant.name,
          subdomain: newTenant.subdomain,
          loginUrl: this.getLoginUrl(newTenant, plan),
          email: adminUser.email,
          password: password,
          planName: plan.displayName
        });
      }

      // 5. Create tenant user association
      await TenantUser.create([{
        userId: adminUser._id,
        tenantId: newTenant._id,
        roleId: await this.getAdminRoleId(),
        status: 'active'
      }], { session });

      await session.commitTransaction();

      return {
        tenant: newTenant,
        subscription: subscription[0],
        user: adminUser
      };

    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  /**
   * Generate system-managed subdomain for non-Enterprise plans
   */
  async generateSystemSubdomain(tenantName) {
    const base = tenantName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 10);

    let subdomain = base;
    let counter = 1;

    // Find available system subdomain
    while (await Tenant.findOne({ subdomain })) {
      subdomain = `${base}${counter}`;
      counter++;

      if (counter > 100) {
        // Fallback to random if too many attempts
        subdomain = `tenant-${Math.random().toString(36).substring(2, 10)}`;
        break;
      }
    }

    return subdomain;
  }

  /**
   * Get appropriate login URL based on plan
   */
  getLoginUrl(tenant, plan) {
    if (plan.features.customDomain && tenant.customDomain) {
      return `https://${tenant.customDomain}/login`;
    } else if (plan.features.customDomain) {
      return `https://${tenant.subdomain}.${process.env.APP_DOMAIN}/login`;
    } else {
      // For non-Enterprise, use main app with tenant context
      return `${process.env.FRONTEND_URL}/login?tenant=${tenant._id}`;
    }
  }
}

export default new TenantService();