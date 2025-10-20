import mongoose from 'mongoose';
import crypto from 'crypto';

const refreshTokenSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
    unique: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 }
  },
  createdByIp: {
    type: String,
    required: true
  },
  userAgent: {
    type: String,
    required: true
  },
  deviceInfo: {
    browser: String,
    os: String,
    device: String,
    fingerprint: String
  },
  isActive: {
    type: Boolean,
    default: true
  },
  revokedAt: Date,
  revokedByIp: String,
  revokedReason: {
    type: String,
    enum: ['logout', 'security', 'expired', 'replaced', 'admin']
  },
  replacedByToken: String,
  
  // Session tracking
  sessionId: {
    type: String,
    required: true
  },
  lastUsedAt: {
    type: Date,
    default: Date.now
  },
  usageCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Indexes
refreshTokenSchema.index({ token: 1 });
refreshTokenSchema.index({ user: 1 });
refreshTokenSchema.index({ expiresAt: 1 });
refreshTokenSchema.index({ sessionId: 1 });
refreshTokenSchema.index({ createdAt: -1 });

// Virtual for isExpired
refreshTokenSchema.virtual('isExpired').get(function() {
  return Date.now() >= this.expiresAt.getTime();
});

// Virtual for isRevoked
refreshTokenSchema.virtual('isRevoked').get(function() {
  return !!this.revokedAt;
});

// Virtual for isValid
refreshTokenSchema.virtual('isValid').get(function() {
  return this.isActive && !this.isExpired && !this.isRevoked;
});

// Static method to generate token
refreshTokenSchema.statics.generateToken = function() {
  return crypto.randomBytes(40).toString('hex');
};

// Static method to create refresh token
refreshTokenSchema.statics.createToken = async function(userId, ipAddress, userAgent, deviceInfo = {}) {
  const token = this.generateToken();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7 days
  
  const sessionId = crypto.randomBytes(16).toString('hex');
  
  const refreshToken = new this({
    token,
    user: userId,
    expiresAt,
    createdByIp: ipAddress,
    userAgent,
    deviceInfo,
    sessionId
  });
  
  await refreshToken.save();
  return refreshToken;
};

// Instance method to revoke token
refreshTokenSchema.methods.revoke = function(ipAddress, reason = 'logout') {
  this.revokedAt = new Date();
  this.revokedByIp = ipAddress;
  this.revokedReason = reason;
  this.isActive = false;
  return this.save();
};

// Instance method to replace token
refreshTokenSchema.methods.replace = async function(ipAddress, userAgent, deviceInfo = {}) {
  // Revoke current token
  await this.revoke(ipAddress, 'replaced');
  
  // Create new token
  const newToken = await this.constructor.createToken(
    this.user,
    ipAddress,
    userAgent,
    deviceInfo
  );
  
  // Link tokens
  this.replacedByToken = newToken.token;
  await this.save();
  
  return newToken;
};

// Instance method to update usage
refreshTokenSchema.methods.updateUsage = function() {
  this.lastUsedAt = new Date();
  this.usageCount += 1;
  return this.save();
};

// Static method to cleanup expired tokens
refreshTokenSchema.statics.cleanupExpired = async function() {
  return this.deleteMany({
    $or: [
      { expiresAt: { $lt: new Date() } },
      { revokedAt: { $exists: true } }
    ]
  });
};

// Static method to revoke all user tokens
refreshTokenSchema.statics.revokeAllUserTokens = async function(userId, ipAddress, reason = 'security') {
  return this.updateMany(
    { user: userId, isActive: true },
    {
      revokedAt: new Date(),
      revokedByIp: ipAddress,
      revokedReason: reason,
      isActive: false
    }
  );
};

// Pre-save middleware
refreshTokenSchema.pre('save', function(next) {
  if (this.isNew && !this.sessionId) {
    this.sessionId = crypto.randomBytes(16).toString('hex');
  }
  next();
});

export default mongoose.model('RefreshToken', refreshTokenSchema);