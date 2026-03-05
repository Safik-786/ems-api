import paymentService from '../services/payment.service.js';
import subscriptionService from '../services/subscription.service.js';
import { Subscription } from '../models/Subscription.js';

class PaymentController {
  /**
   * Create payment session
   */
  async createPaymentSession(req, res) {
    try {
      const { planId, paymentMethod = 'stripe' } = req.body;
      
      // Determine if it's for tenant or user
      const tenantId = req.user.tenantId || null;
      const userId = req.user._id;

      const session = await subscriptionService.getPaymentSession(
        planId,
        tenantId,
        userId,
        paymentMethod
      );

      res.status(200).json({
        success: true,
        message: 'Payment session created successfully',
        data: { session }
      });
    } catch (error) {
      console.error('Create payment session error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to create payment session',
        errors: [error.message]
      });
    }
  }

  /**
   * Verify payment (for frontend callback)
   */
  async verifyPayment(req, res) {
    try {
      const { paymentMethod, sessionId, orderId, paymentId, signature } = req.body;
      const userId = req.user._id;

      let subscription;

      if (paymentMethod === 'stripe') {
        subscription = await this.verifyStripePayment(sessionId);
      } else if (paymentMethod === 'razorpay') {
        subscription = await this.verifyRazorpayPayment(orderId, paymentId, signature);
      } else {
        throw new Error('Unsupported payment method');
      }

      res.status(200).json({
        success: true,
        message: 'Payment verified successfully',
        data: { subscription }
      });
    } catch (error) {
      console.error('Verify payment error:', error);
      res.status(400).json({
        success: false,
        message: 'Payment verification failed',
        errors: [error.message]
      });
    }
  }

  /**
   * Handle Stripe webhook
   */
  async handleStripeWebhook(req, res) {
    const sig = req.headers['stripe-signature'];
    
    try {
      const event = paymentService.verifyStripeWebhook(req.body, sig);

      // Handle the event
      switch (event.type) {
        case 'checkout.session.completed':
          await this.handleStripeCheckoutCompleted(event.data.object);
          break;
        case 'payment_intent.succeeded':
          console.log('Payment succeeded');
          break;
        default:
          console.log(`Unhandled event type: ${event.type}`);
      }

      res.json({ received: true });
    } catch (err) {
      console.error('Webhook error:', err.message);
      res.status(400).send(`Webhook Error: ${err.message}`);
    }
  }

  /**
   * Handle Razorpay webhook
   */
  async handleRazorpayWebhook(req, res) {
    try {
      const webhookBody = JSON.parse(req.body.toString());
      
      // Verify webhook signature
      const crypto = require('crypto');
      const shasum = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET);
      shasum.update(JSON.stringify(webhookBody));
      const digest = shasum.digest('hex');

      if (digest !== req.headers['x-razorpay-signature']) {
        throw new Error('Invalid webhook signature');
      }

      // Handle webhook event
      switch (webhookBody.event) {
        case 'payment.captured':
          await this.handleRazorpayPaymentCaptured(webhookBody.payload);
          break;
        case 'payment.failed':
          console.log('Payment failed:', webhookBody.payload);
          break;
        default:
          console.log(`Unhandled event: ${webhookBody.event}`);
      }

      res.json({ status: 'ok' });
    } catch (err) {
      console.error('Razorpay webhook error:', err);
      res.status(400).json({ error: err.message });
    }
  }

  /**
   * Get payment history
   */
  async getPaymentHistory(req, res) {
    try {
      const userId = req.user._id;
      const tenantId = req.user.tenantId;

      let query = {};
      if (tenantId) {
        query.tenantId = tenantId;
      } else {
        query.userId = userId;
      }

      const payments = await Subscription.find(query)
        .populate('planId')
        .sort({ createdAt: -1 })
        .select('planId startDate endDate status paymentDetails');

      res.status(200).json({
        success: true,
        message: 'Payment history retrieved successfully',
        data: { payments }
      });
    } catch (error) {
      console.error('Get payment history error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve payment history',
        errors: [error.message]
      });
    }
  }

  // Helper methods
  async verifyStripePayment(sessionId) {
    const paymentService = await import('../services/payment.service.js').then(m => m.default);
    const stripe = paymentService.stripe;

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['payment_intent']
    });

    if (session.payment_status !== 'paid') {
      throw new Error('Payment not completed');
    }

    const { planId, tenantId, userId } = session.metadata;

    return await paymentService.handleSuccessfulPayment({
      planId,
      tenantId: tenantId || null,
      userId: userId || null,
      paymentMethod: 'stripe',
      transactionId: session.payment_intent.id,
      amount: session.amount_total / 100
    });
  }

  async verifyRazorpayPayment(orderId, paymentId, signature) {
    const paymentService = await import('../services/payment.service.js').then(m => m.default);

    if (!paymentService.verifyRazorpaySignature(orderId, paymentId, signature)) {
      throw new Error('Invalid payment signature');
    }

    // Get order details from Razorpay
    const order = await paymentService.razorpay.orders.fetch(orderId);
    
    if (order.status !== 'paid') {
      throw new Error('Payment not completed');
    }

    const { planId, tenantId, userId } = order.notes;

    return await paymentService.handleSuccessfulPayment({
      planId,
      tenantId: tenantId || null,
      userId: userId || null,
      paymentMethod: 'razorpay',
      transactionId: paymentId,
      amount: order.amount / 100
    });
  }

  async handleStripeCheckoutCompleted(session) {
    if (session.metadata.type === 'subscription') {
      await this.verifyStripePayment(session.id);
    }
  }

  async handleRazorpayPaymentCaptured(payload) {
    const payment = payload.payment.entity;
    const orderId = payment.order_id;

    const order = await this.razorpay.orders.fetch(orderId);
    if (order.notes.type === 'subscription') {
      const { planId, tenantId, userId } = order.notes;
      
      await paymentService.handleSuccessfulPayment({
        planId,
        tenantId: tenantId || null,
        userId: userId || null,
        paymentMethod: 'razorpay',
        transactionId: payment.id,
        amount: payment.amount / 100
      });
    }
  }
}

export default new PaymentController();