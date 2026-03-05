import Joi from "joi";

// src/validators/subscriptionValidators.js
export const createSubscriptionPlanSchema = Joi.object({
    name: Joi.string().trim().min(2).max(50).required(),
    displayName: Joi.string().trim().min(2).max(100).required(),
    description: Joi.string().max(1000).allow(''),
    price: Joi.object({
        amount: Joi.number().min(0).required(),
        currency: Joi.string().uppercase().length(3).default('INR')
    }).required(),
    duration: Joi.object({
        value: Joi.number().integer().min(1).required(),
        unit: Joi.string().valid('day', 'month', 'year').default('month')
    }).required(),
    features: Joi.object({
        maxUsers: Joi.number().integer().min(1).default(10),
        maxExams: Joi.number().integer().min(1).default(5),
        maxQuestionsPerExam: Joi.number().integer().min(1).default(50),
        storageLimit: Joi.number().integer().min(100).default(1024),
        customBranding: Joi.boolean().default(false),
        customDomain: Joi.boolean().default(false),
        analytics: Joi.boolean().default(false),
        apiAccess: Joi.boolean().default(false),
        prioritySupport: Joi.boolean().default(false)
    }),
    tierLevel: Joi.number().integer().min(0).max(3).default(0),
    isFree: Joi.boolean().default(false)
});

export const createSubscriptionSchema = Joi.object({
    planId: Joi.string().hex().length(24).required(),
    autoRenew: Joi.boolean().default(false),
    paymentMethod: Joi.string().valid('stripe', 'razorpay', 'manual', 'free').default('free')
});

export const updateSubscriptionSchema = Joi.object({
    status: Joi.string().valid('active', 'expired', 'cancelled', 'suspended'),
    autoRenew: Joi.boolean(),
    cancelReason: Joi.string().max(500)
}).min(1);

// 1️⃣ Initialize Subscription Schema
export const initializeSubscriptionSchema = Joi.object({
  planId: Joi.string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .required()
    .messages({
      'string.pattern.base': 'Valid plan ID is required',
      'any.required': 'Plan ID is required'
    }),

  paymentMethod: Joi.string()
    .valid('stripe', 'razorpay')
    .optional()
    .messages({
      'any.only': 'Payment method must be stripe or razorpay'
    })
});


// 2️⃣ Payment Success Schema
export const paymentSuccessSchema = Joi.object({
  paymentId: Joi.string().required().messages({
    'any.required': 'Payment ID is required'
  }),

  orderId: Joi.string().required().messages({
    'any.required': 'Order ID is required'
  }),

  planId: Joi.string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .required()
    .messages({
      'string.pattern.base': 'Valid plan ID is required',
      'any.required': 'Plan ID is required'
    }),

  tenantData: Joi.object({
    name: Joi.string()
      .min(2)
      .max(100)
      .required()
      .messages({
        'string.min': 'Tenant name must be between 2 and 100 characters',
        'string.max': 'Tenant name must be between 2 and 100 characters',
        'any.required': 'Tenant name is required'
      }),

    subdomain: Joi.string()
      .pattern(/^[a-z0-9-]+$/)
      .required()
      .messages({
        'string.pattern.base':
          'Subdomain can only contain lowercase letters, numbers, and hyphens',
        'any.required': 'Subdomain is required'
      }),

    contactEmail: Joi.string()
      .email()
      .required()
      .messages({
        'string.email': 'Valid contact email is required',
        'any.required': 'Contact email is required'
      })
  })
    .required()
    .messages({
      'any.required': 'Tenant data is required'
    })
});


// 3️⃣ Tenant Form Data Schema
export const tenantFormDataSchema = Joi.object({
  planId: Joi.string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .required()
    .messages({
      'string.pattern.base': 'Valid plan ID is required',
      'any.required': 'Plan ID is required'
    })
});
