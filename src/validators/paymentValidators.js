import Joi from 'joi';

export const createPaymentSessionSchema = Joi.object({
  planId: Joi.string().hex().length(24).required()
    .messages({
      'string.hex': 'Invalid plan ID format',
      'string.length': 'Plan ID must be 24 characters long',
      'any.required': 'Plan ID is required'
    }),
  paymentMethod: Joi.string().valid('stripe', 'razorpay').default('stripe')
});

export const verifyPaymentSchema = Joi.object({
  paymentMethod: Joi.string().valid('stripe', 'razorpay').required(),
  sessionId: Joi.when('paymentMethod', {
    is: 'stripe',
    then: Joi.string().required(),
    otherwise: Joi.forbidden()
  }),
  orderId: Joi.when('paymentMethod', {
    is: 'razorpay',
    then: Joi.string().required(),
    otherwise: Joi.forbidden()
  }),
  paymentId: Joi.when('paymentMethod', {
    is: 'razorpay',
    then: Joi.string().required(),
    otherwise: Joi.forbidden()
  }),
  signature: Joi.when('paymentMethod', {
    is: 'razorpay',
    then: Joi.string().required(),
    otherwise: Joi.forbidden()
  })
});