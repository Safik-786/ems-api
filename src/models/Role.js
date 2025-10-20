// src/models/Role.js
import mongoose from 'mongoose';

const roleSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    default: null // null for system-level roles
  },
  roleName: {
    type: String,
    required: [true, 'Role name is required'],
    trim: true,
    uppercase: true
  },
  displayName: {
    type: String,
    required: [true, 'Display name is required'],
    trim: true
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  permissions: [{
    type: String,
    enum: [
      // User Management
      'create_user', 'view_user', 'edit_user', 'delete_user',
      // Exam Management
      'create_exam', 'view_exam', 'edit_exam', 'delete_exam', 'publish_exam',
      // Question Management
      'create_question', 'view_question', 'edit_question', 'delete_question',
      // Result Management
      'view_results', 'export_results', 'modify_results',
      // Tenant Management
      'manage_tenant', 'manage_branding', 'manage_subscription',
      // Role Management
      'create_role', 'view_role', 'edit_role', 'delete_role', 'assign_role',
      // Settings
      'manage_settings', 'view_analytics'
    ]
  }],
  isSystemRole: {
    type: Boolean,
    default: false // true for super_admin, tenant_admin roles
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Compound index for tenant-specific role names
roleSchema.index({ tenantId: 1, roleName: 1 }, { unique: true });
roleSchema.index({ isSystemRole: 1 });

// Validate system roles cannot have tenantId
roleSchema.pre('save', function(next) {
  if (this.isSystemRole && this.tenantId) {
    next(new Error('System roles cannot be assigned to a specific tenant'));
  }
  if (!this.isSystemRole && !this.tenantId) {
    next(new Error('Custom roles must be assigned to a tenant'));
  }
  next();
});

export default mongoose.model('Role', roleSchema);
