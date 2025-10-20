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
