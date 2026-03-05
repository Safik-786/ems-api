import Stripe from 'stripe';
import Razorpay from 'razorpay';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import { Subscription } from '../models/Subscription.js';
import Tenant from '../models/Tenant.js';

class PaymentService {
  constructor() {
    // Initialize Stripe
    this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    
    // Initialize Razorpay
    this.razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    });
  }

  /**
   * Create payment session for subscription
   */
  async createPaymentSession(planId, tenantId, userId, paymentMethod = 'stripe') {
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) {
      throw new Error('Subscription plan not found');
    }

    if (plan.isFree) {
      throw new Error('Free plans do not require payment');
    }

    const subscriptionData = {
      planId,
      tenantId,
      userId,
      amount: plan.price.amount,
      currency: plan.price.currency,
      planName: plan.displayName
    };

    if (paymentMethod === 'stripe') {
      return await this.createStripeSession(subscriptionData);
    } else if (paymentMethod === 'razorpay') {
      return await this.createRazorpayOrder(subscriptionData);
    } else {
      throw new Error('Unsupported payment method');
    }
  }

  /**
   * Create Stripe checkout session
   */
  async createStripeSession(subscriptionData) {
    const { planId, tenantId, userId, amount, currency, planName } = subscriptionData;

    const session = await this.stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: {
              name: planName,
              description: `Subscription for ${planName} plan`
            },
            unit_amount: Math.round(amount * 100), // Convert to cents/paisa
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${process.env.FRONTEND_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL}/payment/cancel`,
      metadata: {
        planId: planId.toString(),
        tenantId: tenantId ? tenantId.toString() : '',
        userId: userId ? userId.toString() : '',
        type: 'subscription'
      }
    });

    return {
      sessionId: session.id,
      paymentUrl: session.url,
      type: 'stripe'
    };
  }

  /**
   * Create Razorpay order
   */
  async createRazorpayOrder(subscriptionData) {
    const { planId, tenantId, userId, amount, currency, planName } = subscriptionData;

    const options = {
      amount: Math.round(amount * 100), // Convert to paisa
      currency: currency,
      receipt: `sub_${Date.now()}`,
      notes: {
        planId: planId.toString(),
        tenantId: tenantId ? tenantId.toString() : '',
        userId: userId ? userId.toString() : '',
        planName: planName,
        type: 'subscription'
      }
    };

    const order = await this.razorpay.orders.create(options);

    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      key: process.env.RAZORPAY_KEY_ID,
      type: 'razorpay'
    };
  }

  /**
   * Handle successful payment and create subscription
   */
  async handleSuccessfulPayment(paymentData) {
    const { planId, tenantId, userId, paymentMethod, transactionId, amount } = paymentData;

    const subscriptionService = await import('./subscription.service.js').then(m => m.default);
    
    const paymentDetails = {
      method: paymentMethod,
      transactionId,
      amount,
      paidAt: new Date()
    };

    if (tenantId) {
      // Tenant subscription
      return await subscriptionService.createSubscription(
        tenantId,
        planId,
        paymentDetails
      );
    } else if (userId) {
      // User subscription (paid individual plan)
      return await subscriptionService.createPaidUserSubscription(
        userId,
        planId,
        paymentDetails
      );
    } else {
      throw new Error('Either tenantId or userId is required');
    }
  }

  /**
   * Verify Razorpay payment signature
   */
  verifyRazorpaySignature(orderId, paymentId, signature) {
    const crypto = require('crypto');
    const hmac = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET);
    hmac.update(orderId + '|' + paymentId);
    const generatedSignature = hmac.digest('hex');
    
    return generatedSignature === signature;
  }

  /**
   * Verify Stripe webhook signature
   */
  verifyStripeWebhook(payload, signature) {
    try {
      const event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      );
      return event;
    } catch (err) {
      throw new Error(`Webhook signature verification failed: ${err.message}`);
    }
  }
}

export default new PaymentService();