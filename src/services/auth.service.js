import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';
import { redisUtils } from '../config/redis.js';
import {
  generateTokenPair,
  generateSecureToken,
  getClientIP,
  parseUserAgent,
  generateDeviceFingerprint,
  calculateExpiry
} from '../utils/helpers.js';
import { CACHE_KEYS, TOKEN_TYPES, ACCOUNT_STATUS, RATE_LIMITS } from '../utils/constants.js';
import { logger, authLogger, logAuthAttempt, logUserAction } from '../utils/logger.js';
import { emailService } from './email.service.js';

class AuthService {
  // Register new user
  async register(userData, req) {
    try {
      const { firstName, lastName, email, password } = userData;
      const ip = getClientIP(req);
      const userAgent = req.get('User-Agent');
      const deviceInfo = parseUserAgent(userAgent);

      // Create user
      const user = new User({
        firstName,
        lastName,
        email,
        password,
        metadata: {
          registrationIP: ip,
          registrationUserAgent: userAgent
        }
      });

      // Generate email verification token
      const verificationToken = generateSecureToken();
      user.emailVerificationToken = verificationToken;
      user.emailVerificationExpires = calculateExpiry('24h');

      await user.save();

      // Cache verification token
      await redisUtils.setEx(
        CACHE_KEYS.EMAIL_VERIFICATION(verificationToken),
        { userId: user._id, email: user.email },
        24 * 60 * 60 // 24 hours
      );

      // Send verification email
      await emailService.sendVerificationEmail(user.email, verificationToken, user.fullName);

      // Log registration
      logUserAction(user._id, 'register', { ip, userAgent, email });

      return {
        user: this.sanitizeUser(user),
        verificationToken
      };
    } catch (error) {
      logger.error('Registration error:', error);
      throw error;
    }
  }

  // Login user
  async login(credentials, req) {
    try {
      const { email, password, twoFactorCode, rememberMe = false } = credentials;
      const ip = getClientIP(req);
      const userAgent = req.get('User-Agent');
      const deviceInfo = parseUserAgent(userAgent);
      const fingerprint = generateDeviceFingerprint(req);

      // Check rate limiting
      const attempts = await redisUtils.get(CACHE_KEYS.LOGIN_ATTEMPTS(email)) || 0;
      if (attempts >= RATE_LIMITS.LOGIN.max) {
        logAuthAttempt(email, false, ip, userAgent, { reason: 'rate_limited' });
        throw new Error('Too many login attempts. Please try again later.');
      }

      // Find user and validate credentials
      const user = await User.findByCredentials(email, password);

      // Check account status
      // if (user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
      //   logAuthAttempt(email, false, ip, userAgent, { reason: 'account_inactive', status: user.accountStatus });
      //   throw new Error(`Account is ${user.accountStatus}. Please contact support.`);
      // }

      // Check email verification
      if (!user.isEmailVerified) {
        logAuthAttempt(email, false, ip, userAgent, { reason: 'email_not_verified' });
        throw new Error('Please verify your email address before logging in.');
      }

      // Handle 2FA if enabled
      if (user.twoFactorEnabled) {
        if (!twoFactorCode) {
          // Store temporary login state
          const tempToken = generateSecureToken();
          await redisUtils.setEx(
            CACHE_KEYS.TWO_FACTOR_TEMP(tempToken),
            {
              userId: user._id,
              ip,
              userAgent,
              fingerprint,
              timestamp: Date.now()
            },
            10 * 60 // 10 minutes
          );

          logAuthAttempt(email, false, ip, userAgent, { reason: '2fa_required' });
          return {
            requiresTwoFactor: true,
            tempToken,
            message: 'Two-factor authentication required'
          };
        }

        // Verify 2FA code
        const isValid2FA = user.verify2FAToken(twoFactorCode) ||
          user.useBackupCode(twoFactorCode);

        if (!isValid2FA) {
          await this.incrementLoginAttempts(email);
          logAuthAttempt(email, false, ip, userAgent, { reason: 'invalid_2fa' });
          throw new Error('Invalid two-factor authentication code');
        }

        if (user.useBackupCode(twoFactorCode)) {
          await user.save(); // Save updated backup codes
        }
      }

      // Clear login attempts
      await redisUtils.del(CACHE_KEYS.LOGIN_ATTEMPTS(email));

      // Generate tokens
      const { accessToken, refreshToken: refreshTokenJWT } = generateTokenPair(user._id, user.email);

      // Create refresh token record
      const refreshToken = await RefreshToken.createToken(
        user._id,
        ip,
        userAgent,
        { ...deviceInfo, fingerprint }
      );

      // Update user login info
      user.lastLogin = new Date();
      user.loginHistory.unshift({
        ip,
        userAgent,
        location: await this.getLocationFromIP(ip),
        timestamp: new Date(),
        success: true
      });

      // Keep only last 10 login records
      if (user.loginHistory.length > 10) {
        user.loginHistory = user.loginHistory.slice(0, 10);
      }

      await user.save();

      // Log successful login
      logAuthAttempt(email, true, ip, userAgent, { userId: user._id });
      logUserAction(user._id, 'login', { ip, userAgent, device: deviceInfo.device });

      return {
        user: this.sanitizeUser(user),
        accessToken,
        refreshToken: refreshToken.token,
        expiresIn: process.env.JWT_ACCESS_EXPIRE || '15m'
      };
    } catch (error) {
      if (error.message !== 'Too many login attempts. Please try again later.') {
        await this.incrementLoginAttempts(credentials.email);
      }
      throw error;
    }
  }

  // Complete 2FA login
  async complete2FALogin(tempToken, twoFactorCode) {
    try {
      // Get temporary login state
      const tempData = await redisUtils.get(CACHE_KEYS.TWO_FACTOR_TEMP(tempToken));
      if (!tempData) {
        throw new Error('Invalid or expired temporary token');
      }

      const user = await User.findById(tempData.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Verify 2FA code
      const isValid2FA = user.verify2FAToken(twoFactorCode) ||
        user.useBackupCode(twoFactorCode);

      if (!isValid2FA) {
        await this.incrementLoginAttempts(user.email);
        throw new Error('Invalid two-factor authentication code');
      }

      if (user.useBackupCode(twoFactorCode)) {
        await user.save(); // Save updated backup codes
      }

      // Clean up temporary token
      await redisUtils.del(CACHE_KEYS.TWO_FACTOR_TEMP(tempToken));

      // Generate tokens
      const { accessToken } = generateTokenPair(user._id, user.email);

      const refreshToken = await RefreshToken.createToken(
        user._id,
        tempData.ip,
        tempData.userAgent,
        { fingerprint: tempData.fingerprint }
      );

      // Update user login info
      user.lastLogin = new Date();
      await user.save();

      logAuthAttempt(user.email, true, tempData.ip, tempData.userAgent, {
        userId: user._id,
        method: '2fa_completion'
      });

      return {
        user: this.sanitizeUser(user),
        accessToken,
        refreshToken: refreshToken.token,
        expiresIn: process.env.JWT_ACCESS_EXPIRE || '15m'
      };
    } catch (error) {
      logger.error('2FA completion error:', error);
      throw error;
    }
  }

  // Refresh access token
  async refreshToken(tokenString, req) {
    try {
      const ip = getClientIP(req);
      const userAgent = req.get('User-Agent');

      // Find refresh token
      const refreshToken = await RefreshToken.findOne({
        token: tokenString,
        isActive: true
      }).populate('user');

      if (!refreshToken || !refreshToken.isValid) {
        throw new Error('Invalid or expired refresh token');
      }

      const user = refreshToken.user;

      // Check if user is still active
      if (user.accountStatus !== ACCOUNT_STATUS.ACTIVE || !user.isActive) {
        await refreshToken.revoke(ip, 'user_inactive');
        throw new Error('User account is not active');
      }

      // Generate new tokens
      const { accessToken } = generateTokenPair(user._id, user.email);

      // Update token usage
      await refreshToken.updateUsage();

      logUserAction(user._id, 'token_refresh', { ip, userAgent });

      return {
        user: this.sanitizeUser(user),
        accessToken,
        refreshToken: refreshToken.token,
        expiresIn: process.env.JWT_ACCESS_EXPIRE || '15m'
      };
    } catch (error) {
      logger.error('Token refresh error:', error);
      throw error;
    }
  }

  // Logout user
  async logout(user, tokenString, req) {
    try {
      const ip = getClientIP(req);
      const userAgent = req.get('User-Agent');

      if (tokenString) {
        const refreshToken = await RefreshToken.findOne({ token: tokenString });
        if (refreshToken) {
          await refreshToken.revoke(ip, 'logout');
        }
      }

      logUserAction(user._id, 'logout', { ip, userAgent });

      return { message: 'Logged out successfully' };
    } catch (error) {
      logger.error('Logout error:', error);
      throw error;
    }
  }

  // Logout all sessions
  async logoutAll(user, req) {
    try {
      const ip = getClientIP(req);

      await RefreshToken.revokeAllUserTokens(user._id, ip, 'logout_all');

      logUserAction(user._id, 'logout_all', { ip });

      return { message: 'Logged out from all devices successfully' };
    } catch (error) {
      logger.error('Logout all error:', error);
      throw error;
    }
  }

  // Verify email
  async verifyEmail(token) {
    try {
      // Check cache first
      const cachedData = await redisUtils.get(CACHE_KEYS.EMAIL_VERIFICATION(token));

      let user;
      if (cachedData) {
        user = await User.findById(cachedData.userId);
      } else {
        // Fallback to database
        user = await User.findOne({
          emailVerificationToken: token,
          emailVerificationExpires: { $gt: Date.now() }
        });
      }

      if (!user) {
        throw new Error('Invalid or expired verification token');
      }

      // Update user
      user.isEmailVerified = true;
      user.emailVerificationToken = undefined;
      user.emailVerificationExpires = undefined;
      user.accountStatus = ACCOUNT_STATUS.ACTIVE;

      await user.save();

      // Clean up cache
      await redisUtils.del(CACHE_KEYS.EMAIL_VERIFICATION(token));

      // Send welcome email
      await emailService.sendWelcomeEmail(user.email, user.fullName);

      logUserAction(user._id, 'email_verified', { email: user.email });

      return { message: 'Email verified successfully' };
    } catch (error) {
      logger.error('Email verification error:', error);
      throw error;
    }
  }

  // Resend verification email
  async resendVerificationEmail(email) {
    try {
      const user = await User.findOne({ email });
      if (!user) {
        throw new Error('User not found');
      }

      if (user.isEmailVerified) {
        throw new Error('Email is already verified');
      }

      // Generate new token
      const verificationToken = generateSecureToken();
      user.emailVerificationToken = verificationToken;
      user.emailVerificationExpires = calculateExpiry('24h');

      await user.save();

      // Cache token
      await redisUtils.setEx(
        CACHE_KEYS.EMAIL_VERIFICATION(verificationToken),
        { userId: user._id, email: user.email },
        24 * 60 * 60
      );

      // Send email
      await emailService.sendVerificationEmail(user.email, verificationToken, user.fullName);

      logUserAction(user._id, 'verification_resent', { email });

      return { message: 'Verification email sent successfully' };
    } catch (error) {
      logger.error('Resend verification error:', error);
      throw error;
    }
  }

  // Forgot password
  async forgotPassword(email) {
    try {
      const user = await User.findOne({ email });
      if (!user) {
        // Don't reveal if user exists
        return { message: 'If the email exists, a reset link has been sent' };
      }

      // Generate reset token
      const resetToken = generateSecureToken();
      user.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
      user.passwordResetExpires = calculateExpiry('1h');

      await user.save();

      // Cache token
      await redisUtils.setEx(
        CACHE_KEYS.PASSWORD_RESET(resetToken),
        { userId: user._id, email: user.email },
        60 * 60 // 1 hour
      );

      // Send reset email
      await emailService.sendPasswordResetEmail(user.email, resetToken, user.fullName);

      logUserAction(user._id, 'password_reset_requested', { email });

      return { message: 'Password reset link has been sent to your email' };
    } catch (error) {
      logger.error('Forgot password error:', error);
      throw error;
    }
  }

  // Reset password
  async resetPassword(token, newPassword) {
    try {
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

      const user = await User.findOne({
        passwordResetToken: hashedToken,
        passwordResetExpires: { $gt: Date.now() }
      }).select('+password');

      if (!user) {
        throw new Error('Invalid or expired reset token');
      }

      // Update password
      user.password = newPassword;
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      user.passwordChangedAt = new Date();

      await user.save();

      // Revoke all refresh tokens
      await RefreshToken.revokeAllUserTokens(user._id, 'unknown', 'password_reset');

      // Clean up cache
      await redisUtils.del(CACHE_KEYS.PASSWORD_RESET(token));

      // Send confirmation email
      await emailService.sendPasswordChangeConfirmation(user.email, user.fullName);

      logUserAction(user._id, 'password_reset_completed', { email: user.email });

      return { message: 'Password has been reset successfully' };
    } catch (error) {
      logger.error('Reset password error:', error);
      throw error;
    }
  }

  // Change password
  async changePassword(user, currentPassword, newPassword) {
    try {
      // Verify current password
      const userWithPassword = await User.findById(user._id).select('+password');
      const isCurrentPasswordValid = await userWithPassword.comparePassword(currentPassword);

      if (!isCurrentPasswordValid) {
        throw new Error('Current password is incorrect');
      }

      // Update password
      userWithPassword.password = newPassword;
      userWithPassword.passwordChangedAt = new Date();

      await userWithPassword.save();

      // Revoke all other refresh tokens (keep current session active)
      await RefreshToken.revokeAllUserTokens(user._id, 'unknown', 'password_changed');

      // Send confirmation email
      await emailService.sendPasswordChangeConfirmation(user.email, user.fullName);

      logUserAction(user._id, 'password_changed', { email: user.email });

      return { message: 'Password changed successfully' };
    } catch (error) {
      logger.error('Change password error:', error);
      throw error;
    }
  }

  // Helper methods
  async incrementLoginAttempts(email) {
    try {
      const current = await redisUtils.get(CACHE_KEYS.LOGIN_ATTEMPTS(email)) || 0;
      await redisUtils.setEx(CACHE_KEYS.LOGIN_ATTEMPTS(email), current + 1, 15 * 60); // 15 minutes
    } catch (error) {
      logger.error('Error incrementing login attempts:', error);
    }
  }

  async getLocationFromIP(ip) {
    // Implement IP geolocation service integration
    // For now, return placeholder
    return 'Unknown Location';
  }

  sanitizeUser(user) {
    const userObj = user.toObject();
    delete userObj.password;
    delete userObj.emailVerificationToken;
    delete userObj.passwordResetToken;
    delete userObj.twoFactorSecret;
    delete userObj.twoFactorBackupCodes;
    delete userObj.loginAttempts;
    delete userObj.lockUntil;
    return userObj;
  }
}

export const authService = new AuthService();
export default AuthService;