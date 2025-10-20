// src/middleware/checkSubscription.js
import { Subscription } from '../models/Subscription.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import redisClient from '../config/redis.js';

/**
 * Checks if tenant has an active subscription
 */
export const requireActiveSubscription = async (req, res, next) => {
  try {
    if (!req.tenant) {
      return res.status(400).json({
        success: false,
        message: 'Tenant context required',
        errors: []
      });
    }

    // Super admin bypass
    if (req.user?.role === 'super_admin') {
      return next();
    }

    // Check cache first
    const cacheKey = `subscription:${req.tenant._id}`;
    const cached = await redisClient.get(cacheKey);
    
    let subscription;
    if (cached) {
      subscription = JSON.parse(cached);
    } else {
      subscription = await Subscription.findOne({
        tenantId: req.tenant._id,
        status: 'active',
        endDate: { $gt: new Date() }
      }).populate('planId');

      if (subscription) {
        await redisClient.setex(cacheKey, 300, JSON.stringify(subscription));
      }
    }

    if (!subscription) {
      return res.status(403).json({
        success: false,
        message: 'No active subscription found',
        errors: ['Please subscribe to a plan to continue']
      });
    }

    req.subscription = subscription;
    next();
  } catch (error) {
    console.error('Subscription check error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking subscription',
      errors: [error.message]
    });
  }
};

/**
 * Checks if specific feature is available in current plan
 */
export const requireFeature = (featureName) => {
  return async (req, res, next) => {
    try {
      if (!req.subscription) {
        return res.status(403).json({
          success: false,
          message: 'Subscription required',
          errors: []
        });
      }

      const plan = req.subscription.planId;
      const hasFeature = plan.features[featureName];

      if (!hasFeature) {
        return res.status(403).json({
          success: false,
          message: `Feature '${featureName}' not available in your plan`,
          errors: ['Please upgrade your subscription to access this feature']
        });
      }

      next();
    } catch (error) {
      console.error('Feature check error:', error);
      res.status(500).json({
        success: false,
        message: 'Error checking feature availability',
        errors: [error.message]
      });
    }
  };
};

/**
 * Checks usage limits for a specific resource
 */
export const checkUsageLimit = (resourceType) => {
  return async (req, res, next) => {
    try {
      // For individual user subscriptions (free tier)
      if (req.user && !req.tenant) {
        const userSubscription = await Subscription.findOne({
          userId: req.user._id,
          status: 'active',
          endDate: { $gt: new Date() }
        }).populate('planId');

        if (!userSubscription) {
          return res.status(403).json({
            success: false,
            message: 'No active subscription found',
            errors: []
          });
        }

        const plan = userSubscription.planId;
        const usage = userSubscription.usage[resourceType] || 0;
        const limit = plan.features[`max${capitalize(resourceType)}`];

        if (usage >= limit) {
          return res.status(403).json({
            success: false,
            message: `${capitalize(resourceType)} limit reached`,
            errors: [`You have reached your plan limit of ${limit} ${resourceType}`]
          });
        }

        req.subscription = userSubscription;
        req.currentUsage = usage;
        req.usageLimit = limit;
        return next();
      }

      // For tenant subscriptions
      if (!req.subscription) {
        return res.status(403).json({
          success: false,
          message: 'Subscription required',
          errors: []
        });
      }

      const plan = req.subscription.planId;
      const usage = req.subscription.usage[resourceType] || 0;
      const limit = plan.features[`max${capitalize(resourceType)}`];

      if (usage >= limit) {
        return res.status(403).json({
          success: false,
          message: `${capitalize(resourceType)} limit reached`,
          errors: [`Your plan allows ${limit} ${resourceType}. Please upgrade to add more.`]
        });
      }

      req.currentUsage = usage;
      req.usageLimit = limit;
      next();
    } catch (error) {
      console.error('Usage limit check error:', error);
      res.status(500).json({
        success: false,
        message: 'Error checking usage limits',
        errors: [error.message]
      });
    }
  };
};

/**
 * Increment usage counter for a resource
 */
export const incrementUsage = async (subscriptionId, resourceType, amount = 1) => {
  try {
    const updateField = `usage.${resourceType}`;
    await Subscription.findByIdAndUpdate(
      subscriptionId,
      { $inc: { [updateField]: amount } }
    );

    // Invalidate cache
    const subscription = await Subscription.findById(subscriptionId);
    if (subscription) {
      const cacheKey = subscription.tenantId 
        ? `subscription:${subscription.tenantId}`
        : `subscription:user:${subscription.userId}`;
      await redisClient.del(cacheKey);
    }
  } catch (error) {
    console.error('Usage increment error:', error);
  }
};

/**
 * Decrement usage counter for a resource
 */
export const decrementUsage = async (subscriptionId, resourceType, amount = 1) => {
  try {
    const updateField = `usage.${resourceType}`;
    await Subscription.findByIdAndUpdate(
      subscriptionId,
      { $inc: { [updateField]: -amount } }
    );

    // Invalidate cache
    const subscription = await Subscription.findById(subscriptionId);
    if (subscription) {
      const cacheKey = subscription.tenantId 
        ? `subscription:${subscription.tenantId}`
        : `subscription:user:${subscription.userId}`;
      await redisClient.del(cacheKey);
    }
  } catch (error) {
    console.error('Usage decrement error:', error);
  }
};

// Helper function
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}