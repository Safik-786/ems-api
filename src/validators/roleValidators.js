import Joi from "joi";

// src/validators/roleValidators.js
export const createRoleSchema = Joi.object({
    roleName: Joi.string().trim().uppercase().min(2).max(50).required()
        .messages({
            'string.empty': 'Role name is required'
        }),
    displayName: Joi.string().trim().min(2).max(100).required(),
    description: Joi.string().max(500).allow(''),
    permissions: Joi.array().items(
        Joi.string().valid(
            'create_user', 'view_user', 'edit_user', 'delete_user',
            'create_exam', 'view_exam', 'edit_exam', 'delete_exam', 'publish_exam',
            'create_question', 'view_question', 'edit_question', 'delete_question',
            'view_results', 'export_results', 'modify_results',
            'manage_tenant', 'manage_branding', 'manage_subscription',
            'create_role', 'view_role', 'edit_role', 'delete_role', 'assign_role',
            'manage_settings', 'view_analytics'
        )
    ).min(1).required()
        .messages({
            'array.min': 'At least one permission is required'
        })
});

export const updateRoleSchema = Joi.object({
    displayName: Joi.string().trim().min(2).max(100),
    description: Joi.string().max(500).allow(''),
    permissions: Joi.array().items(
        Joi.string().valid(
            'create_user', 'view_user', 'edit_user', 'delete_user',
            'create_exam', 'view_exam', 'edit_exam', 'delete_exam', 'publish_exam',
            'create_question', 'view_question', 'edit_question', 'delete_question',
            'view_results', 'export_results', 'modify_results',
            'manage_tenant', 'manage_branding', 'manage_subscription',
            'create_role', 'view_role', 'edit_role', 'delete_role', 'assign_role',
            'manage_settings', 'view_analytics'
        )
    ).min(1),
    isActive: Joi.boolean()
}).min(1);

export const assignRoleSchema = Joi.object({
    userId: Joi.string().hex().length(24).required(),
    roleId: Joi.string().hex().length(24).required()
});
