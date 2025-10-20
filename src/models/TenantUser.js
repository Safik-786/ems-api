
// src/models/TenantUser.js
import mongoose from 'mongoose';

const tenantUserSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true
  },
  roleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Role',
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'invited'],
    default: 'active'
  },
  invitedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  joinedAt: {
    type: Date,
    default: Date.now
  },
  lastAccessedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Compound unique index
tenantUserSchema.index({ userId: 1, tenantId: 1 }, { unique: true });
tenantUserSchema.index({ tenantId: 1, status: 1 });
tenantUserSchema.index({ userId: 1 });

// Method to check if user has permission
tenantUserSchema.methods.hasPermission = async function(permission) {
  const role = await mongoose.model('Role').findById(this.roleId);
  return role && role.permissions.includes(permission);
};

export const TenantUser = mongoose.model('TenantUser', tenantUserSchema);