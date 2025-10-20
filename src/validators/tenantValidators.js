// src/validators/tenantValidators.js
import Joi from 'joi';

export const createTenantSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required()
        .messages({
            'string.empty': 'Tenant name is required',
            'string.min': 'Tenant name must be at least 2 characters',
            'string.max': 'Tenant name cannot exceed 100 characters'
        }),
    subdomain: Joi.string().trim().lowercase()
        .pattern(/^[a-z0-9-]+$/)
        .min(3).max(50).required()
        .messages({
            'string.pattern.base': 'Subdomain can only contain lowercase letters, numbers, and hyphens',
            'string.min': 'Subdomain must be at least 3 characters'
        }),
    contactEmail: Joi.string().email().lowercase().required()
        .messages({
            'string.email': 'Please provide a valid email address'
        }),
    logoUrl: Joi.string().uri().allow(null, ''),
    themeColor: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).default('#4F46E5')
        .messages({
            'string.pattern.base': 'Theme color must be a valid hex color (e.g., #4F46E5)'
        }),
    subscriptionPlanId: Joi.string().hex().length(24).allow(null)
});

export const updateTenantSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100),
    contactEmail: Joi.string().email().lowercase(),
    logoUrl: Joi.string().uri().allow(null, ''),
    themeColor: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/),
    customDomain: Joi.string().hostname().allow(null, ''),
    status: Joi.string().valid('active', 'suspended', 'pending')
}).min(1);

export const updateBrandingSchema = Joi.object({
    logoUrl: Joi.string().uri().allow(null, ''),
    themeColor: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/),
    customDomain: Joi.string().hostname().allow(null, ''),
    emailTemplateTheme: Joi.string().valid('default', 'modern', 'minimal')
}).min(1);
