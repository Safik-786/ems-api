// src/services/subscriptionService.js
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import { Subscription } from '../models/Subscription.js';
import Tenant from '../models/Tenant.js';
import cacheService from './cache.service.js';
import { incrementUsage, decrementUsage } from '../middleware/checkSubscription.js';

class SubscriptionService {
  /**
   * Get all active subscription plans
   */
  async getActivePlans() {
    // Check cache first
    const cached = await cacheService.get('plans:active');
    if (cached) return cached;

    const plans = await SubscriptionPlan.find({ isActive: true })
      .sort({ tierLevel: 1 })
      .lean();

    // Cache for 2 hours
    await cacheService.cachePlans(plans);

    return plans;
  }

  /**
   * Get plan by ID
   */
  async getPlanById(planId) {
    return await SubscriptionPlan.findById(planId);
  }

  /**
   * Create subscription plan (Admin only)
   */
  async createPlan(planData) {
    const existingPlan = await SubscriptionPlan.findOne({
      name: planData.name
    });

    if (existingPlan) {
      throw new Error('Plan with this name already exists');
    }

    const plan = await SubscriptionPlan.create(planData);

    // Invalidate cache
    await cacheService.del('plans:active');

    return plan;
  }

  /**
   * Update subscription plan
   */
  async updatePlan(planId, updateData) {
    const plan = await SubscriptionPlan.findByIdAndUpdate(
      planId,
      updateData,
      { new: true, runValidators: true }
    );

    if (!plan) {
      throw new Error('Plan not found');
    }

    // Invalidate cache
    await cacheService.del('plans:active');

    return plan;
  }

  /**
   * Create subscription for tenant
   */
  async createSubscription(tenantId, planId, paymentDetails = {}) {
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) {
      throw new Error('Subscription plan not found');
    }

    if (!plan.isActive) {
      throw new Error('This subscription plan is not available');
    }

    // Check if tenant already has active subscription
    const existingSubscription = await Subscription.findOne({
      tenantId,
      status: 'active',
      endDate: { $gt: new Date() }
    });

    if (existingSubscription) {
      throw new Error('Tenant already has an active subscription');
    }

    // Calculate dates
    const startDate = new Date();
    const endDate = this.calculateEndDate(startDate, plan.duration);

    const subscription = await Subscription.create({
      tenantId,
      planId,
      startDate,
      endDate,
      status: plan.isFree ? 'active' : 'active',
      autoRenew: paymentDetails.autoRenew || false,
      paymentDetails: {
        method: paymentDetails.method || (plan.isFree ? 'free' : 'manual'),
        transactionId: paymentDetails.transactionId,
        amount: plan.price.amount,
        currency: plan.price.currency,
        paidAt: plan.isFree ? new Date() : paymentDetails.paidAt
      }
    });

    // Update tenant
    await Tenant.findByIdAndUpdate(tenantId, {
      subscriptionPlan: planId,
      status: 'active',
      'settings.maxUsers': plan.features.maxUsers,
      'settings.maxExams': plan.features.maxExams,
      'settings.storageLimit': plan.features.storageLimit
    });

    // Invalidate cache
    await cacheService.invalidateTenant(tenantId);

    return subscription.populate('planId');
  }

  /**
   * Create subscription for individual user (free tier)
   */
  async createUserSubscription(userId, planId) {
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) {
      throw new Error('Subscription plan not found');
    }

    if (!plan.isFree) {
      throw new Error('Only free plans can be assigned to individual users');
    }

    // Check if user already has active subscription
    const existingSubscription = await Subscription.findOne({
      userId,
      status: 'active',
      endDate: { $gt: new Date() }
    });

    if (existingSubscription) {
      throw new Error('User already has an active subscription');
    }

    const startDate = new Date();
    const endDate = this.calculateEndDate(startDate, plan.duration);

    const subscription = await Subscription.create({
      userId,
      planId,
      startDate,
      endDate,
      status: 'active',
      paymentDetails: {
        method: 'free',
        amount: 0,
        currency: plan.price.currency,
        paidAt: new Date()
      }
    });

    return subscription.populate('planId');
  }

  /**
 * Create paid subscription for individual user
 */

  async createPaidUserSubscription(userId, planId, paymentDetails = {}) {
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) {
      throw new Error('Subscription plan not found');
    }

    // Check if user already has active subscription
    const existingSubscription = await Subscription.findOne({
      userId,
      status: 'active',
      endDate: { $gt: new Date() }
    });

    if (existingSubscription) {
      throw new Error('User already has an active subscription');
    }

    const startDate = new Date();
    const endDate = this.calculateEndDate(startDate, plan.duration);

    const subscription = await Subscription.create({
      userId,
      planId,
      startDate,
      endDate,
      status: 'active',
      autoRenew: paymentDetails.autoRenew || false,
      paymentDetails: {
        method: paymentDetails.method,
        transactionId: paymentDetails.transactionId,
        amount: plan.price.amount,
        currency: plan.price.currency,
        paidAt: paymentDetails.paidAt || new Date()
      }
    });

    return subscription.populate('planId');
  }


  /**
   * Get payment session for subscription
   */
  async getPaymentSession(planId, tenantId = null, userId = null, paymentMethod = 'stripe') {
    const paymentService = await import('./payment.service.js').then(m => m.default);

    return await paymentService.createPaymentSession(
      planId,
      tenantId,
      userId,
      paymentMethod
    );
  }
  /**
   * Renew subscription
   */
  async renewSubscription(subscriptionId, paymentDetails = {}) {
    const subscription = await Subscription.findById(subscriptionId)
      .populate('planId');

    if (!subscription) {
      throw new Error('Subscription not found');
    }

    const plan = subscription.planId;
    const newEndDate = this.calculateEndDate(subscription.endDate, plan.duration);

    subscription.endDate = newEndDate;
    subscription.status = 'active';
    subscription.paymentDetails = {
      ...subscription.paymentDetails,
      ...paymentDetails,
      paidAt: new Date()
    };

    await subscription.save();

    // Invalidate cache
    if (subscription.tenantId) {
      await cacheService.invalidateTenant(subscription.tenantId);
    }

    return subscription;
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(subscriptionId, reason) {
    const subscription = await Subscription.findById(subscriptionId);

    if (!subscription) {
      throw new Error('Subscription not found');
    }

    subscription.status = 'cancelled';
    subscription.autoRenew = false;
    subscription.cancelledAt = new Date();
    subscription.cancelReason = reason;

    await subscription.save();

    // Invalidate cache
    if (subscription.tenantId) {
      await cacheService.invalidateTenant(subscription.tenantId);
    }

    return subscription;
  }

  /**
   * Get tenant subscription
   */
  async getTenantSubscription(tenantId) {
    const subscription = await Subscription.findOne({
      tenantId,
      status: { $in: ['active', 'trial'] }
    }).populate('planId');

    return subscription;
  }

  /**
   * Get user subscription (for free tier)
   */
  async getUserSubscription(userId) {
    const subscription = await Subscription.findOne({
      userId,
      status: { $in: ['active', 'trial'] }
    }).populate('planId');

    return subscription;
  }

  /**
   * Get usage statistics
   */
  async getUsageStats(subscriptionId) {
    const subscription = await Subscription.findById(subscriptionId)
      .populate('planId');

    if (!subscription) {
      throw new Error('Subscription not found');
    }

    const plan = subscription.planId;
    const usage = subscription.usage;

    return {
      plan: {
        name: plan.displayName,
        tier: plan.tierLevel
      },
      usage: {
        users: {
          current: usage.users || 0,
          limit: plan.features.maxUsers,
          percentage: ((usage.users || 0) / plan.features.maxUsers) * 100
        },
        exams: {
          current: usage.exams || 0,
          limit: plan.features.maxExams,
          percentage: ((usage.exams || 0) / plan.features.maxExams) * 100
        },
        storage: {
          current: usage.storage || 0,
          limit: plan.features.storageLimit,
          percentage: ((usage.storage || 0) / plan.features.storageLimit) * 100
        }
      },
      subscription: {
        status: subscription.status,
        startDate: subscription.startDate,
        endDate: subscription.endDate,
        daysRemaining: Math.ceil((subscription.endDate - new Date()) / (1000 * 60 * 60 * 24))
      }
    };
  }

  /**
   * Check and update expired subscriptions
   */
  async checkExpiredSubscriptions() {
    const expiredSubscriptions = await Subscription.find({
      status: 'active',
      endDate: { $lt: new Date() }
    });

    for (const subscription of expiredSubscriptions) {
      subscription.status = 'expired';
      await subscription.save();

      // Update tenant status
      if (subscription.tenantId) {
        await Tenant.findByIdAndUpdate(subscription.tenantId, {
          status: 'suspended'
        });
        await cacheService.invalidateTenant(subscription.tenantId);
      }
    }

    return expiredSubscriptions.length;
  }

  // Helper method
  calculateEndDate(startDate, duration) {
    const endDate = new Date(startDate);

    switch (duration.unit) {
      case 'day':
        endDate.setDate(endDate.getDate() + duration.value);
        break;
      case 'month':
        endDate.setMonth(endDate.getMonth() + duration.value);
        break;
      case 'year':
        endDate.setFullYear(endDate.getFullYear() + duration.value);
        break;
    }

    return endDate;
  }
}

export default new SubscriptionService();
