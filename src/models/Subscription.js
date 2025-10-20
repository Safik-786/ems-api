
// src/models/Subscription.js
import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null // For individual user subscriptions (free tier)
  },
  planId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SubscriptionPlan',
    required: true
  },
  startDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  endDate: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'expired', 'cancelled', 'suspended', 'trial'],
    default: 'active'
  },
  autoRenew: {
    type: Boolean,
    default: false
  },
  paymentDetails: {
    method: {
      type: String,
      enum: ['stripe', 'razorpay', 'manual', 'free'],
      default: 'free'
    },
    transactionId: String,
    amount: Number,
    currency: String,
    paidAt: Date,
    invoiceUrl: String
  },
  usage: {
    users: { type: Number, default: 0 },
    exams: { type: Number, default: 0 },
    storage: { type: Number, default: 0 } // in MB
  },
  cancelledAt: {
    type: Date,
    default: null
  },
  cancelReason: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Indexes
subscriptionSchema.index({ tenantId: 1, status: 1 });
subscriptionSchema.index({ userId: 1, status: 1 });
subscriptionSchema.index({ endDate: 1 });
subscriptionSchema.index({ status: 1 });

// Check if subscription is active
subscriptionSchema.methods.isActive = function() {
  return this.status === 'active' && this.endDate > new Date();
};

// Check if usage exceeds limits
subscriptionSchema.methods.checkUsageLimits = async function() {
  const plan = await mongoose.model('SubscriptionPlan').findById(this.planId);
  if (!plan) return { exceeded: false };

  const exceeded = {
    users: this.usage.users >= plan.features.maxUsers,
    exams: this.usage.exams >= plan.features.maxExams,
    storage: this.usage.storage >= plan.features.storageLimit
  };

  return {
    exceeded: exceeded.users || exceeded.exams || exceeded.storage,
    details: exceeded
  };
};

export const Subscription = mongoose.model('Subscription', subscriptionSchema);