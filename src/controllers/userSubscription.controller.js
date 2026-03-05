// src/controllers/publicSubscriptionController.js
import subscriptionService from '../services/subscription.service.js';
import tenantService from '../services/tenant.service.js';

class PublicSubscriptionController {
    /**
     * Get tenant creation form data based on plan features
     */
    async getTenantFormData(req, res) {
        try {
            const { planId } = req.params;

            const plan = await subscriptionService.getPlanById(planId);
            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: 'Plan not found',
                    errors: []
                });
            }

            // Get complete tenant form data with plan-aware configuration
            const formData = await tenantService.getTenantFormData(planId);

            res.status(200).json({
                success: true,
                message: 'Tenant form data retrieved successfully',
                data: formData
            });
        } catch (error) {
            console.error('Get tenant form data error:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get form data',
                errors: [error.message]
            });
        }
    }

    /**
     * Check subdomain availability (only for Enterprise plans)
     */
    async checkSubdomainAvailability(req, res) {
        try {
            const { planId, subdomain } = req.params;

            // First check if the plan allows custom domains
            const plan = await subscriptionService.getPlanById(planId);
            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: 'Plan not found',
                    errors: []
                });
            }

            if (!plan.features.customDomain) {
                return res.status(400).json({
                    success: false,
                    message: 'Custom domains are not available for this plan',
                    data: { available: false, allowed: false }
                });
            }

            const available = await tenantService.checkSubdomainAvailability(subdomain);

            res.status(200).json({
                success: true,
                message: available ? 'Subdomain is available' : 'Subdomain is already taken',
                data: {
                    available,
                    allowed: true,
                    subdomain,
                    previewUrl: `${subdomain}.${process.env.APP_DOMAIN}`
                }
            });
        } catch (error) {
            console.error('Check subdomain availability error:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to check subdomain availability',
                errors: [error.message]
            });
        }
    }

    /**
     * Generate subdomain suggestions (only for Enterprise plans)
     */
    async generateSubdomainSuggestions(req, res) {
        try {
            const { planId } = req.params;
            const { baseName = '' } = req.query;

            // Check if the plan allows custom domains
            const plan = await subscriptionService.getPlanById(planId);
            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: 'Plan not found',
                    errors: []
                });
            }

            if (!plan.features.customDomain) {
                return res.status(200).json({
                    success: true,
                    message: 'Custom domains not available for this plan',
                    data: { suggestions: [], allowed: false }
                });
            }

            const suggestions = await tenantService.generateSubdomainSuggestions(baseName);

            res.status(200).json({
                success: true,
                message: 'Subdomain suggestions generated successfully',
                data: {
                    suggestions,
                    allowed: true,
                    baseName
                }
            });
        } catch (error) {
            console.error('Generate suggestions error:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to generate suggestions',
                errors: [error.message]
            });
        }
    }

    /**
     * Initialize subscription process - get plans and prepare payment
     */
    async initializeSubscription(req, res) {
        try {
            const { planId, paymentMethod = 'razorpay', tenantData } = req.body;

            // Validate plan exists and is active
            const plan = await subscriptionService.getPlanById(planId);
            if (!plan || !plan.isActive) {
                return res.status(404).json({
                    success: false,
                    message: 'Plan not found or inactive',
                    errors: []
                });
            }

            // Validate tenant data against plan features
            await tenantService.validateTenantData(tenantData, plan);

            const session = await subscriptionService.getPaymentSession(
                planId,
                null, // tenantId will be created after payment
                req.user?._id, // user ID if logged in
                paymentMethod,
                tenantData // pass tenant data for post-payment processing
            );

            res.status(200).json({
                success: true,
                message: 'Payment session created successfully',
                data: { session }
            });
        } catch (error) {
            console.error('Initialize subscription error:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to initialize subscription',
                errors: [error.message]
            });
        }
    }

    /**
     * Handle successful payment and create tenant
     */
    async handlePaymentSuccess(req, res) {
        try {
            const {
                paymentId,
                orderId,
                planId,
                tenantData,
                paymentMethod
            } = req.body;

            // Verify payment
            const paymentService = await import('./payment.service.js').then(m => m.default);
            const paymentVerified = await paymentService.verifyPayment(
                paymentId,
                orderId,
                paymentMethod
            );

            if (!paymentVerified) {
                return res.status(400).json({
                    success: false,
                    message: 'Payment verification failed',
                    errors: ['Invalid payment']
                });
            }

            // Create tenant with subscription
            const result = await tenantService.createTenantWithSubscription(
                tenantData,
                planId,
                {
                    method: paymentMethod,
                    transactionId: paymentId,
                    paidAt: new Date(),
                    autoRenew: req.body.autoRenew || false
                }
            );

            res.status(201).json({
                success: true,
                message: 'Tenant created successfully. Credentials have been sent to your email.',
                data: {
                    tenantId: result.tenant._id,
                    subdomain: result.tenant.subdomain,
                    tenantName: result.tenant.name,
                    loginUrl: result.tenant.loginUrl // This should be set in tenant service
                }
            });
        } catch (error) {
            console.error('Payment success handling error:', error);

            // Handle specific error cases
            if (error.message.includes('Subdomain is already taken')) {
                return res.status(400).json({
                    success: false,
                    message: 'Subdomain is no longer available. Please try a different one.',
                    errors: [error.message]
                });
            }

            if (error.message.includes('not available for this plan')) {
                return res.status(400).json({
                    success: false,
                    message: 'Feature not available for selected plan',
                    errors: [error.message]
                });
            }

            res.status(400).json({
                success: false,
                message: 'Failed to process payment success',
                errors: [error.message]
            });
        }
    }
}

export default new PublicSubscriptionController();