
// src/controllers/subscriptionController.js
import subscriptionService from '../services/subscription.service.js';

class SubscriptionController {
  /**
   * Get all active plans
   */
  async getPlans(req, res) {
    try {
      const plans = await subscriptionService.getActivePlans();

      res.status(200).json({
        success: true,
        message: 'Subscription plans retrieved successfully',
        data: { plans }
      });
    } catch (error) {
      console.error('Get plans error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve plans',
        errors: [error.message]
      });
    }
  }

  /**
   * Create subscription plan (Admin only)
   */
  async createPlan(req, res) {
    try {
      const plan = await subscriptionService.createPlan(req.body);

      res.status(201).json({
        success: true,
        message: 'Subscription plan created successfully',
        data: { plan }
      });
    } catch (error) {
      console.error('Create plan error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to create plan',
        errors: [error.message]
      });
    }
  }

  /**
   * Subscribe tenant to a plan
   */
  async subscribeTenant(req, res) {
    try {
      const subscription = await subscriptionService.createSubscription(
        req.params.tenantId,
        req.body.planId,
        req.body
      );

      res.status(201).json({
        success: true,
        message: 'Subscription created successfully',
        data: { subscription }
      });
    } catch (error) {
      console.error('Subscribe tenant error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to create subscription',
        errors: [error.message]
      });
    }
  }

  /**
   * Subscribe user to free tier
   */
  async subscribeUser(req, res) {
    try {
      const subscription = await subscriptionService.createUserSubscription(
        req.user._id,
        req.body.planId
      );

      res.status(201).json({
        success: true,
        message: 'Free tier subscription activated successfully',
        data: { subscription }
      });
    } catch (error) {
      console.error('Subscribe user error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to activate subscription',
        errors: [error.message]
      });
    }
  }

  /**
   * Renew subscription
   */
  async renewSubscription(req, res) {
    try {
      const subscription = await subscriptionService.renewSubscription(
        req.params.subscriptionId,
        req.body
      );

      res.status(200).json({
        success: true,
        message: 'Subscription renewed successfully',
        data: { subscription }
      });
    } catch (error) {
      console.error('Renew subscription error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to renew subscription',
        errors: [error.message]
      });
    }
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(req, res) {
    try {
      const subscription = await subscriptionService.cancelSubscription(
        req.params.subscriptionId,
        req.body.reason
      );

      res.status(200).json({
        success: true,
        message: 'Subscription cancelled successfully',
        data: { subscription }
      });
    } catch (error) {
      console.error('Cancel subscription error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to cancel subscription',
        errors: [error.message]
      });
    }
  }

  /**
   * Get tenant subscription
   */
  async getTenantSubscription(req, res) {
    try {
      const subscription = await subscriptionService.getTenantSubscription(
        req.params.tenantId
      );

      if (!subscription) {
        return res.status(404).json({
          success: false,
          message: 'No active subscription found',
          errors: []
        });
      }

      res.status(200).json({
        success: true,
        message: 'Subscription retrieved successfully',
        data: { subscription }
      });
    } catch (error) {
      console.error('Get subscription error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve subscription',
        errors: [error.message]
      });
    }
  }

  /**
   * Get usage statistics
   */
  async getUsageStats(req, res) {
    try {
      const stats = await subscriptionService.getUsageStats(
        req.params.subscriptionId
      );

      res.status(200).json({
        success: true,
        message: 'Usage statistics retrieved successfully',
        data: stats
      });
    } catch (error) {
      console.error('Get usage stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve usage statistics',
        errors: [error.message]
      });
    }
  }
}

export default new SubscriptionController();