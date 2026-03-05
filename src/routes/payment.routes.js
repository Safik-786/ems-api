import express from 'express';
import paymentController from '../controllers/payment.controller.js';
import { authenticate } from '../middleware/auth.js';
import { requireSuperAdmin, requireTenantAdmin } from '../middleware/authorize.js';
import { validate } from '../validators/validate.js';
import { createPaymentSessionSchema, verifyPaymentSchema } from '../validators/paymentValidators.js';

const router = express.Router();

// Protected routes
router.use(authenticate);

// Create payment session
router.post(
  '/session',
  validate(createPaymentSessionSchema),
  paymentController.createPaymentSession
);

// Verify payment (for frontend callback)
router.post(
  '/verify',
  validate(verifyPaymentSchema),
  paymentController.verifyPayment
);

// Webhook endpoints (no auth required for webhooks)
router.post(
  '/webhook/stripe',
  express.raw({ type: 'application/json' }),
  paymentController.handleStripeWebhook
);

router.post(
  '/webhook/razorpay',
  express.raw({ type: 'application/json' }),
  paymentController.handleRazorpayWebhook
);

// Get payment history
router.get(
  '/history',
  paymentController.getPaymentHistory
);

export default router;