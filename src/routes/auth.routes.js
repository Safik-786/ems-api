// # Routes

// ## src/routes/authRoutes.js
// ```javascript
import express from 'express';
import {
  register,
  login,
  verify2FA,
  refreshToken,
  logout,
  logoutAll,
  verifyEmail,
  resendVerificationEmail,
  forgotPassword,
  resetPassword,
  changePassword,
  getProfile,
  updateProfile,
  get2FASetup,
  enable2FA,
  disable2FA,
  generateBackupCodes,
  get2FAStatus,
  getSessions,
  revokeSession,
  getAllUsers,
  updateUserStatus,
  updateUserRole,
  deleteUser,
  getAuthStats,
  getCurrentUser,
  deactivateAccount,
  checkEmailExists
} from '../controllers/auth.controller.js';

import {
  authenticate,
  optionalAuth,
  authorize,
  isAdmin,
  isAdminOrModerator,
  ownershipOrAdmin,
  requireEmailVerification,
  validateRefreshToken,
  deviceFingerprint,
  trackSession,
  securityHeaders
} from '../middleware/auth.js';

import {
  loginLimiter,
  registerLimiter,
  passwordResetLimiter,
  emailVerificationLimiter,
  twoFactorLimiter,
  apiLimiter
} from '../middleware/rateLimiter.js';

import {
  handleValidationErrors,
  sanitizeBody,
  validateContentType
} from '../middleware/validator.js';

import {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
  changePasswordValidator,
  updateProfileValidator,
  enable2FAValidator,
  verify2FAValidator,
  verifyBackupCodeValidator,
  refreshTokenValidator,
  verifyEmailValidator,
  resendVerificationValidator,
  revokeTokenValidator,
  searchUsersValidator
} from '../validators/authValidator.js';

const router = express.Router();

// Apply security headers to all routes
router.use(securityHeaders);

// Apply device fingerprinting to all routes
router.use(deviceFingerprint);

// Public routes (no authentication required)

/**
 * @swagger
 * tags:
 *   - name: Authentication
 *     description: User authentication endpoints
 *   - name: Two-Factor Authentication
 *     description: 2FA management endpoints
 *   - name: Profile
 *     description: User profile management
 *   - name: Session Management
 *     description: User session management
 *   - name: Admin
 *     description: Administrative endpoints
 *   - name: Utilities
 *     description: Utility endpoints
 */

// Registration
router.post('/register', 
  registerLimiter,
  validateContentType(),
  registerValidator,
  handleValidationErrors,
  sanitizeBody(['firstName', 'lastName', 'email', 'password', 'confirmPassword', 'acceptTerms']),
  register
);

// Login
router.post('/login',
  loginLimiter,
  validateContentType(),
  loginValidator,
  handleValidationErrors,
  sanitizeBody(['email', 'password', 'twoFactorCode', 'rememberMe']),
  login
);

// Complete 2FA login
router.post('/verify-2fa',
  twoFactorLimiter,
  validateContentType(),
  verify2FAValidator,
  handleValidationErrors,
  sanitizeBody(['tempToken', 'twoFactorCode']),
  verify2FA
);

// Refresh token
router.post('/refresh-token',
  validateContentType(),
  refreshTokenValidator,
  handleValidationErrors,
  validateRefreshToken,
  refreshToken
);

// Email verification
router.get('/verify-email/:token',
  verifyEmailValidator,
  handleValidationErrors,
  verifyEmail
);

// Resend verification email
router.post('/resend-verification',
  emailVerificationLimiter,
  validateContentType(),
  resendVerificationValidator,
  handleValidationErrors,
  sanitizeBody(['email']),
  resendVerificationEmail
);

// Forgot password
router.post('/forgot-password',
  passwordResetLimiter,
  validateContentType(),
  forgotPasswordValidator,
  handleValidationErrors,
  sanitizeBody(['email']),
  forgotPassword
);

// Reset password
router.post('/reset-password',
  validateContentType(),
  resetPasswordValidator,
  handleValidationErrors,
  sanitizeBody(['token', 'password', 'confirmPassword']),
  resetPassword
);

// Check email availability
router.post('/check-email',
  validateContentType(),
  sanitizeBody(['email']),
  checkEmailExists
);

// Protected routes (authentication required)

// Apply authentication and session tracking to all routes below
router.use(authenticate);
router.use(trackSession);
router.use(apiLimiter);

// Current user info
router.get('/me', getCurrentUser);

// Logout
router.post('/logout',
  validateContentType(),
  sanitizeBody(['refreshToken']),
  logout
);

// Logout from all devices
router.post('/logout-all', logoutAll);

// Profile management
router.get('/profile', getProfile);

router.put('/profile',
  validateContentType(),
  updateProfileValidator,
  handleValidationErrors,
  sanitizeBody([
    'firstName', 'lastName', 'phone', 'dateOfBirth', 
    'address', 'preferences'
  ]),
  updateProfile
);

// Password management
router.post('/change-password',
  validateContentType(),
  changePasswordValidator,
  handleValidationErrors,
  sanitizeBody(['currentPassword', 'newPassword', 'confirmPassword']),
  changePassword
);

// Account deactivation
router.post('/deactivate',
  validateContentType(),
  sanitizeBody(['password', 'reason']),
  deactivateAccount
);

// Two-Factor Authentication routes
router.get('/2fa/setup',
  requireEmailVerification,
  get2FASetup
);

router.post('/2fa/enable',
  twoFactorLimiter,
  requireEmailVerification,
  validateContentType(),
  enable2FAValidator,
  handleValidationErrors,
  sanitizeBody(['secret', 'twoFactorCode']),
  enable2FA
);

router.post('/2fa/disable',
  twoFactorLimiter,
  validateContentType(),
  sanitizeBody(['currentPassword', 'twoFactorCode']),
  disable2FA
);

router.post('/2fa/backup-codes',
  twoFactorLimiter,
  validateContentType(),
  sanitizeBody(['currentPassword', 'twoFactorCode']),
  generateBackupCodes
);

router.get('/2fa/status', get2FAStatus);

// Session management
router.get('/sessions', getSessions);

router.delete('/sessions/:sessionId',
  revokeSession
);

// Admin routes (admin access required)

// Users management
router.get('/admin/users',
  isAdmin,
  searchUsersValidator,
  handleValidationErrors,
  getAllUsers
);

router.patch('/admin/users/:userId/status',
  isAdmin,
  validateContentType(),
  sanitizeBody(['status', 'reason']),
  updateUserStatus
);

router.patch('/admin/users/:userId/role',
  isAdmin,
  validateContentType(),
  sanitizeBody(['role']),
  updateUserRole
);

router.delete('/admin/users/:userId',
  isAdmin,
  deleteUser
);

// Statistics
router.get('/admin/stats',
  isAdmin,
  getAuthStats
);

// Error handling for undefined routes
router.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
});

export default router;