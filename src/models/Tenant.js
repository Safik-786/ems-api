// src/models/Tenant.js
import mongoose from 'mongoose';

const tenantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Tenant name is required'],
    trim: true,
    maxlength: [100, 'Tenant name cannot exceed 100 characters']
  },
  subdomain: {
    type: String,
    required: [true, 'Subdomain is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^[a-z0-9-]+$/, 'Subdomain can only contain lowercase letters, numbers, and hyphens']
  },
  logoUrl: {
    type: String,
    default: null
  },
  themeColor: {
    type: String,
    default: '#4F46E5',
    match: [/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color format']
  },
  contactEmail: {
    type: String,
    required: [true, 'Contact email is required'],
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Invalid email format']
  },
  status: {
    type: String,
    enum: ['active', 'suspended', 'pending'],
    default: 'pending'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subscriptionPlan: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SubscriptionPlan',
    default: null
  },
  customDomain: {
    type: String,
    default: null,
    sparse: true,
    unique: true
  },
  emailTemplateTheme: {
    type: String,
    default: 'default'
  },
  settings: {
    maxUsers: { type: Number, default: 10 },
    maxExams: { type: Number, default: 5 },
    storageLimit: { type: Number, default: 1024 } // in MB
  },
  metadata: {
    type: Map,
    of: String,
    default: {}
  }
}, {
  timestamps: true
});

// Indexes
tenantSchema.index({ subdomain: 1 });
tenantSchema.index({ customDomain: 1 });
tenantSchema.index({ status: 1 });
tenantSchema.index({ createdAt: -1 });

// Virtual for full domain
tenantSchema.virtual('fullDomain').get(function() {
  return this.customDomain || `${this.subdomain}.yourdomain.com`;
});

// Check if tenant is active
tenantSchema.methods.isActive = function() {
  return this.status === 'active';
};

// Pre-save hook to validate subdomain
tenantSchema.pre('save', function(next) {
  if (this.subdomain) {
    const reserved = ['www', 'api', 'admin', 'app', 'mail', 'ftp'];
    if (reserved.includes(this.subdomain)) {
      next(new Error('This subdomain is reserved'));
    }
  }
  next();
});

export default mongoose.model('Tenant', tenantSchema);