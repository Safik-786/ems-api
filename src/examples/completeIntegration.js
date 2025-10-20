// examples/completeIntegration.js
/**
 * Complete integration example showing how all Phase 1 modules work together
 */

import express from 'express';
import { authenticate } from './src/middleware/auth.js';
import { resolveTenant, requireTenant, requireTenantMembership } from './src/middleware/tenantResolver.js';
import { authorize } from './src/middleware/authorize.js';
import { requireActiveSubscription, checkUsageLimit, incrementUsage } from './src/middleware/checkSubscription.js';

const router = express.Router();

// ============================================
// EXAMPLE 1: Create Exam with Multi-Tenant Support
// ============================================
router.post('/exams',
  authenticate,                    // User must be logged in
  resolveTenant,                   // Resolve tenant context
  requireTenant,                   // Tenant context is required
  requireTenantMembership,         // User must belong to tenant
  requireActiveSubscription,       // Tenant must have active subscription
  authorize('create_exam'),        // User must have 'create_exam' permission
  checkUsageLimit('exams'),        // Check if exam limit is reached
  async (req, res) => {
    try {
      // req.tenant - Current tenant
      // req.user - Current user
      // req.subscription - Active subscription
      // req.permissions - User's permissions
      
      const exam = await Exam.create({
        ...req.body,
        tenantId: req.tenant._id,
        createdBy: req.user._id
      });

      // Increment usage counter
      await incrementUsage(req.subscription._id, 'exams');

      res.status(201).json({
        success: true,
        message: 'Exam created successfully',
        data: { exam }
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: 'Failed to create exam',
        errors: [error.message]
      });
    }
  }
);

// ============================================
// EXAMPLE 2: User Registration with Free Tier Auto-Assignment
// ============================================
router.post('/auth/register', async (req, res) => {
  try {
    // 1. Create user account
    const user = await User.create({
      name: req.body.name,
      email: req.body.email,
      password: req.body.password // Hashed in pre-save hook
    });

    // 2. Auto-assign free tier subscription
    const freePlan = await SubscriptionPlan.findOne({ 
      name: 'free', 
      isActive: true 
    });

    if (freePlan) {
      await subscriptionService.createUserSubscription(user._id, freePlan._id);
    }

    // 3. Generate JWT token
    const token = generateToken(user);

    res.status(201).json({
      success: true,
      message: 'Registration successful. Free tier activated!',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email
        },
        token,
        subscription: {
          plan: freePlan.displayName,
          limits: {
            exams: freePlan.features.maxExams,
            questionsPerExam: freePlan.features.maxQuestionsPerExam
          }
        }
      }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Registration failed',
      errors: [error.message]
    });
  }
});

// ============================================
// EXAMPLE 3: Organization Onboarding Flow
// ============================================
router.post('/onboarding/organization', 
  authenticate,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const { organizationData, adminEmail, planId } = req.body;

      // 1. Create tenant
      const tenant = await tenantService.createTenant(
        organizationData,
        req.user._id
      );

      // 2. Create subscription
      const subscription = await subscriptionService.createSubscription(
        tenant._id,
        planId,
        { method: 'stripe', autoRenew: true }
      );

      // 3. Invite admin user
      const inviteToken = generateInviteToken();
      await sendInviteEmail(adminEmail, tenant, inviteToken);

      // 4. Setup default branding
      await brandingService.updateBranding(tenant._id, {
        themeColor: '#4F46E5',
        emailTemplateTheme: 'default'
      });

      res.status(201).json({
        success: true,
        message: 'Organization onboarded successfully',
        data: {
          tenant,
          subscription,
          inviteToken
        }
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: 'Onboarding failed',
        errors: [error.message]
      });
    }
  }
);

// ============================================
// EXAMPLE 4: Multi-Tenant Exam List with Tenant Isolation
// ============================================
router.get('/exams',
  authenticate,
  resolveTenant,
  requireTenant,
  requireTenantMembership,
  authorize('view_exam'),
  async (req, res) => {
    try {
      const { page = 1, limit = 10 } = req.query;

      // Automatically filtered by tenant
      const exams = await Exam.find({ 
        tenantId: req.tenant._id  // Tenant isolation
      })
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(parseInt(limit));

      const total = await Exam.countDocuments({ 
        tenantId: req.tenant._id 
      });

      res.status(200).json({
        success: true,
        message: 'Exams retrieved successfully',
        data: {
          exams,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve exams',
        errors: [error.message]
      });
    }
  }
);

// ============================================
// EXAMPLE 5: Subscription Upgrade Flow
// ============================================
router.post('/subscriptions/upgrade',
  authenticate,
  resolveTenant,
  requireTenant,
  requireTenantAdmin,
  async (req, res) => {
    try {
      const { newPlanId, paymentMethodId } = req.body;

      // 1. Get current subscription
      const currentSubscription = await subscriptionService.getTenantSubscription(
        req.tenant._id
      );

      if (!currentSubscription) {
        throw new Error('No active subscription found');
      }

      // 2. Get new plan details
      const newPlan = await subscriptionService.getPlanById(newPlanId);
      
      if (newPlan.tierLevel <= currentSubscription.planId.tierLevel) {
        throw new Error('Can only upgrade to higher tier plans');
      }

      // 3. Process payment (Stripe/Razorpay)
      // const paymentIntent = await stripe.paymentIntents.create({...});

      // 4. Cancel old subscription
      await subscriptionService.cancelSubscription(
        currentSubscription._id,
        'Upgraded to higher tier'
      );

      // 5. Create new subscription
      const newSubscription = await subscriptionService.createSubscription(
        req.tenant._id,
        newPlanId,
        {
          method: 'stripe',
          transactionId: 'payment-intent-id',
          autoRenew: true
        }
      );

      res.status(200).json({
        success: true,
        message: 'Subscription upgraded successfully',
        data: {
          subscription: newSubscription,
          newLimits: newPlan.features
        }
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: 'Upgrade failed',
        errors: [error.message]
      });
    }
  }
);

// ============================================
// EXAMPLE 6: Dashboard with Usage Statistics
// ============================================
router.get('/dashboard',
  authenticate,
  resolveTenant,
  requireTenant,
  requireTenantMembership,
  async (req, res) => {
    try {
      // Get tenant stats
      const stats = await tenantService.getTenantStats(req.tenant._id);

      // Get subscription details
      const subscription = await subscriptionService.getTenantSubscription(
        req.tenant._id
      );

      // Get usage stats
      const usageStats = subscription 
        ? await subscriptionService.getUsageStats(subscription._id)
        : null;

      // Get recent activity
      const recentExams = await Exam.find({ tenantId: req.tenant._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('createdBy', 'name');

      res.status(200).json({
        success: true,
        message: 'Dashboard data retrieved successfully',
        data: {
          tenant: {
            name: req.tenant.name,
            subdomain: req.tenant.subdomain,
            status: req.tenant.status
          },
          stats,
          usage: usageStats,
          recentActivity: recentExams,
          user: {
            name: req.user.name,
            email: req.user.email,
            role: req.userRole?.displayName,
            permissions: req.permissions
          }
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Failed to load dashboard',
        errors: [error.message]
      });
    }
  }
);

// ============================================
// EXAMPLE 7: Invite User to Tenant
// ============================================
router.post('/tenants/invite',
  authenticate,
  resolveTenant,
  requireTenant,
  requireTenantMembership,
  authorize('create_user'),
  checkUsageLimit('users'),
  async (req, res) => {
    try {
      const { email, roleId } = req.body;

      // 1. Check if user exists
      let user = await User.findOne({ email });
      
      if (!user) {
        // Create new user with invite status
        user = await User.create({
          email,
          status: 'invited',
          invitedBy: req.user._id
        });
      }

      // 2. Assign role in tenant
      const tenantUser = await roleService.assignRole(
        req.tenant._id,
        user._id,
        roleId,
        req.user._id
      );

      // 3. Increment user count
      await incrementUsage(req.subscription._id, 'users');

      // 4. Send invite email
      const inviteToken = generateInviteToken();
      await sendInviteEmail(email, req.tenant, inviteToken);

      res.status(201).json({
        success: true,
        message: 'User invited successfully',
        data: { tenantUser }
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: 'Failed to invite user',
        errors: [error.message]
      });
    }
  }
);

// ============================================
// EXAMPLE 8: Custom Branding for Public Pages
// ============================================
router.get('/public/exam/:examId',
  resolveTenant, // Resolves tenant from subdomain/domain
  async (req, res) => {
    try {
      const exam = await Exam.findById(req.params.examId)
        .populate('tenantId');

      if (!exam) {
        return res.status(404).json({
          success: false,
          message: 'Exam not found',
          errors: []
        });
      }

      // Get tenant branding
      const branding = req.tenant 
        ? await brandingService.getTenantBranding(req.tenant._id)
        : null;

      res.status(200).json({
        success: true,
        message: 'Exam retrieved successfully',
        data: {
          exam,
          branding // Include branding for UI customization
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve exam',
        errors: [error.message]
      });
    }
  }
);

// ============================================
// EXAMPLE 9: Webhook Handler for Payment Events
// ============================================
router.post('/webhooks/stripe',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    try {
      const sig = req.headers['stripe-signature'];
      const event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );

      switch (event.type) {
        case 'payment_intent.succeeded':
          const paymentIntent = event.data.object;
          // Update subscription status
          await Subscription.findOneAndUpdate(
            { 'paymentDetails.transactionId': paymentIntent.id },
            {
              status: 'active',
              'paymentDetails.paidAt': new Date()
            }
          );
          break;

        case 'payment_intent.payment_failed':
          // Handle failed payment
          console.error('Payment failed:', event.data.object);
          break;

        case 'customer.subscription.deleted':
          // Handle subscription cancellation
          const subscription = event.data.object;
          await subscriptionService.cancelSubscription(
            subscription.metadata.subscriptionId,
            'Cancelled via Stripe'
          );
          break;
      }

      res.json({ received: true });
    } catch (error) {
      console.error('Webhook error:', error);
      res.status(400).json({
        success: false,
        message: 'Webhook processing failed',
        errors: [error.message]
      });
    }
  }
);

// ============================================
// EXAMPLE 10: Feature Flag Based on Subscription
// ============================================
router.get('/analytics',
  authenticate,
  resolveTenant,
  requireTenant,
  requireTenantMembership,
  requireActiveSubscription,
  requireFeature('analytics'), // Check if plan includes analytics
  authorize('view_analytics'),
  async (req, res) => {
    try {
      // Only accessible if subscription plan includes analytics feature
      const analyticsData = await generateAnalytics(req.tenant._id);

      res.status(200).json({
        success: true,
        message: 'Analytics data retrieved successfully',
        data: analyticsData
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve analytics',
        errors: [error.message]
      });
    }
  }
);

export default router;

// ============================================
// HELPER FUNCTIONS
// ============================================

// Generate JWT token
function generateToken(user) {
  return jwt.sign(
    { userId: user._id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE }
  );
}

// Send invite email (placeholder)
async function sendInviteEmail(email, tenant, token) {
  // Implement email sending logic
  console.log(`Sending invite to ${email} for tenant ${tenant.name}`);
  // Use nodemailer, SendGrid, etc.
}

// Generate analytics (placeholder)
async function generateAnalytics(tenantId) {
  return {
    totalExams: await Exam.countDocuments({ tenantId }),
    totalUsers: await TenantUser.countDocuments({ tenantId }),
    // Add more analytics...
  };
}