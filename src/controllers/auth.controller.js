// # Auth Controller

// ## src/controllers/authController.js
// ```javascript
import { authService } from '../services/auth.service.js';
import { twoFactorService } from '../services/twoFactor.service.js';
import { emailService } from '../services/email.service.js';
import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';
import { redisUtils } from '../config/redis.js';
import { getClientIP, parseUserAgent, maskSensitiveData } from '../utils/helpers.js';
import { HTTP_STATUS, CACHE_KEYS, USER_ROLES, ACCOUNT_STATUS } from '../utils/constants.js';
import { logger, logUserAction, logAuthAttempt } from '../utils/logger.js';
import { asyncHandler, AppError, sendSuccessResponse, sendErrorResponse } from '../middleware/errorHandler.js';

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - firstName
 *               - lastName
 *               - email
 *               - password
 *               - confirmPassword
 *               - acceptTerms
 *             properties:
 *               firstName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 8
 *               confirmPassword:
 *                 type: string
 *               acceptTerms:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: User registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
export const register = asyncHandler(async (req, res) => {
  console.log(req.body);
  
  const { firstName, lastName, email, password } = req.body;
  const ip = getClientIP(req);

  try {
    const result = await authService.register({
      firstName,
      lastName,
      email,
      password
    }, req);

    logAuthAttempt(email, true, ip, req.get('User-Agent'), { 
      action: 'register',
      userId: result.user._id 
    });

    sendSuccessResponse(res, HTTP_STATUS.CREATED, 
      'Registration successful! Please check your email to verify your account.', {
      user: result.user,
      emailSent: true
    });
  } catch (error) {
    logAuthAttempt(email, false, ip, req.get('User-Agent'), { 
      action: 'register',
      error: error.message 
    });
    throw error;
  }
});

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *               twoFactorCode:
 *                 type: string
 *                 description: Required if 2FA is enabled
 *               rememberMe:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       202:
 *         description: 2FA required
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                 requiresTwoFactor:
 *                   type: boolean
 *                   example: true
 *                 tempToken:
 *                   type: string
 */
export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, req);

  if (result.requiresTwoFactor) {
    return sendSuccessResponse(res, 202, result.message, {
      requiresTwoFactor: true,
      tempToken: result.tempToken
    });
  }

  sendSuccessResponse(res, HTTP_STATUS.OK, 'Login successful', result);
});

/**
 * @swagger
 * /auth/verify-2fa:
 *   post:
 *     summary: Complete 2FA login
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - tempToken
 *               - twoFactorCode
 *             properties:
 *               tempToken:
 *                 type: string
 *               twoFactorCode:
 *                 type: string
 *     responses:
 *       200:
 *         description: 2FA verification successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 */
export const verify2FA = asyncHandler(async (req, res) => {
  const { tempToken, twoFactorCode } = req.body;

  const result = await authService.complete2FALogin(tempToken, twoFactorCode);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, '2FA verification successful', result);
});

/**
 * @swagger
 * /auth/refresh-token:
 *   post:
 *     summary: Refresh access token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token refreshed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 */
export const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  const result = await authService.refreshToken(refreshToken, req);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, 'Token refreshed successfully', result);
});

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Logout user
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Logout successful
 */
export const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  await authService.logout(req.user, refreshToken, req);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, 'Logged out successfully');
});

/**
 * @swagger
 * /auth/logout-all:
 *   post:
 *     summary: Logout from all devices
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logged out from all devices
 */
export const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAll(req.user, req);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, 'Logged out from all devices successfully');
});

/**
 * @swagger
 * /auth/verify-email/{token}:
 *   get:
 *     summary: Verify email address
 *     tags: [Authentication]
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Email verified successfully
 */
export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.params;

  await authService.verifyEmail(token);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, 'Email verified successfully');
});

/**
 * @swagger
 * /auth/resend-verification:
 *   post:
 *     summary: Resend verification email
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Verification email sent
 */
export const resendVerificationEmail = asyncHandler(async (req, res) => {
  const { email } = req.body;

  await authService.resendVerificationEmail(email);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, 'Verification email sent successfully');
});

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     summary: Request password reset
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Password reset email sent
 */
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  await authService.forgotPassword(email);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, 'If the email exists, a password reset link has been sent');
});

/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     summary: Reset password
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - password
 *               - confirmPassword
 *             properties:
 *               token:
 *                 type: string
 *               password:
 *                 type: string
 *               confirmPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Password reset successful
 */
export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;

  await authService.resetPassword(token, password);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, 'Password reset successfully');
});

/**
 * @swagger
 * /auth/change-password:
 *   post:
 *     summary: Change password
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - newPassword
 *               - confirmPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *               newPassword:
 *                 type: string
 *               confirmPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Password changed successfully
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  await authService.changePassword(req.user, currentPassword, newPassword);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, 'Password changed successfully');
});

/**
 * @swagger
 * /auth/profile:
 *   get:
 *     summary: Get user profile
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/User'
 */
export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id)
    .select('-password -emailVerificationToken -passwordResetToken -twoFactorSecret -twoFactorBackupCodes')
    .lean();

  sendSuccessResponse(res, HTTP_STATUS.OK, 'Profile retrieved successfully', { user });
});

/**
 * @swagger
 * /auth/profile:
 *   put:
 *     summary: Update user profile
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               phone:
 *                 type: string
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *               address:
 *                 type: object
 *                 properties:
 *                   street:
 *                     type: string
 *                   city:
 *                     type: string
 *                   state:
 *                     type: string
 *                   country:
 *                     type: string
 *                   zipCode:
 *                     type: string
 *     responses:
 *       200:
 *         description: Profile updated successfully
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const allowedUpdates = [
    'firstName', 'lastName', 'phone', 'dateOfBirth', 
    'address', 'preferences'
  ];

  const updates = {};
  Object.keys(req.body).forEach(key => {
    if (allowedUpdates.includes(key)) {
      updates[key] = req.body[key];
    }
  });

  const user = await User.findByIdAndUpdate(
    req.user._id,
    updates,
    { new: true, runValidators: true }
  ).select('-password -emailVerificationToken -passwordResetToken -twoFactorSecret -twoFactorBackupCodes');

  logUserAction(req.user._id, 'profile_updated', {
    updates: Object.keys(updates),
    ip: getClientIP(req)
  });

  sendSuccessResponse(res, HTTP_STATUS.OK, 'Profile updated successfully', { user });
});

// 2FA Management Controllers

/**
 * @swagger
 * /auth/2fa/setup:
 *   get:
 *     summary: Get 2FA setup information
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 2FA setup information
 */
export const get2FASetup = asyncHandler(async (req, res) => {
  if (req.user.twoFactorEnabled) {
    return sendErrorResponse(res, HTTP_STATUS.BAD_REQUEST, 
      'Two-factor authentication is already enabled');
  }

  const setup = await twoFactorService.generateSetup(req.user);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, '2FA setup information generated', setup);
});

/**
 * @swagger
 * /auth/2fa/enable:
 *   post:
 *     summary: Enable 2FA
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - secret
 *               - twoFactorCode
 *             properties:
 *               secret:
 *                 type: string
 *               twoFactorCode:
 *                 type: string
 *     responses:
 *       200:
 *         description: 2FA enabled successfully
 */
export const enable2FA = asyncHandler(async (req, res) => {
  const { secret, twoFactorCode } = req.body;

  const result = await twoFactorService.enable2FA(req.user, secret, twoFactorCode);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, result.message, {
    backupCodes: result.backupCodes
  });
});

/**
 * @swagger
 * /auth/2fa/disable:
 *   post:
 *     summary: Disable 2FA
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *               twoFactorCode:
 *                 type: string
 *     responses:
 *       200:
 *         description: 2FA disabled successfully
 */
export const disable2FA = asyncHandler(async (req, res) => {
  const { currentPassword, twoFactorCode } = req.body;

  const result = await twoFactorService.disable2FA(req.user, currentPassword, twoFactorCode);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, result.message);
});

/**
 * @swagger
 * /auth/2fa/backup-codes:
 *   post:
 *     summary: Generate new backup codes
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - twoFactorCode
 *             properties:
 *               currentPassword:
 *                 type: string
 *               twoFactorCode:
 *                 type: string
 *     responses:
 *       200:
 *         description: New backup codes generated
 */
export const generateBackupCodes = asyncHandler(async (req, res) => {
  const { currentPassword, twoFactorCode } = req.body;

  const result = await twoFactorService.generateNewBackupCodes(
    req.user, 
    currentPassword, 
    twoFactorCode
  );
  
  sendSuccessResponse(res, HTTP_STATUS.OK, result.message, {
    backupCodes: result.backupCodes
  });
});

/**
 * @swagger
 * /auth/2fa/status:
 *   get:
 *     summary: Get 2FA status
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 2FA status retrieved
 */
export const get2FAStatus = asyncHandler(async (req, res) => {
  const status = await twoFactorService.get2FAStatus(req.user);
  
  sendSuccessResponse(res, HTTP_STATUS.OK, '2FA status retrieved', status);
});

// Session Management Controllers

/**
 * @swagger
 * /auth/sessions:
 *   get:
 *     summary: Get active sessions
 *     tags: [Session Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Active sessions retrieved
 */
export const getSessions = asyncHandler(async (req, res) => {
  const sessions = await RefreshToken.find({ 
    user: req.user._id, 
    isActive: true,
    expiresAt: { $gt: new Date() }
  })
  .select('createdAt lastUsedAt createdByIp userAgent deviceInfo')
  .sort({ lastUsedAt: -1 });

  const formattedSessions = sessions.map(session => ({
    id: session._id,
    createdAt: session.createdAt,
    lastUsedAt: session.lastUsedAt,
    ip: session.createdByIp,
    location: 'Unknown', // Implement geolocation
    device: session.deviceInfo?.device || 'Unknown',
    browser: session.deviceInfo?.browser || 'Unknown',
    os: session.deviceInfo?.os || 'Unknown'
  }));

  sendSuccessResponse(res, HTTP_STATUS.OK, 'Sessions retrieved successfully', {
    sessions: formattedSessions,
    total: formattedSessions.length
  });
});

/**
 * @swagger
 * /auth/sessions/{sessionId}:
 *   delete:
 *     summary: Revoke a specific session
 *     tags: [Session Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Session revoked successfully
 */
export const revokeSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const ip = getClientIP(req);

  const session = await RefreshToken.findOne({
    _id: sessionId,
    user: req.user._id,
    isActive: true
  });

  if (!session) {
    return sendErrorResponse(res, HTTP_STATUS.NOT_FOUND, 'Session not found');
  }

  await session.revoke(ip, 'user_revoked');

  logUserAction(req.user._id, 'session_revoked', { sessionId, ip });

  sendSuccessResponse(res, HTTP_STATUS.OK, 'Session revoked successfully');
});

// Admin Controllers (require admin role)

/**
 * @swagger
 * /auth/admin/users:
 *   get:
 *     summary: Get all users (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, moderator, user]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, pending, suspended, deactivated]
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [createdAt, lastLogin, email, firstName, lastName]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Users retrieved successfully
 */
export const getAllUsers = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    search,
    role,
    status,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = req.query;

  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  // Build query
  const query = {};

  if (search) {
    query.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];
  }

  if (role) query.role = role;
  if (status) query.accountStatus = status;

  // Build sort
  const sort = {};
  sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

  const [users, total] = await Promise.all([
    User.find(query)
      .select('-password -emailVerificationToken -passwordResetToken -twoFactorSecret -twoFactorBackupCodes')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    User.countDocuments(query)
  ]);

  const totalPages = Math.ceil(total / limitNum);

  sendSuccessResponse(res, HTTP_STATUS.OK, 'Users retrieved successfully', {
    users,
    pagination: {
      current: pageNum,
      total: totalPages,
      limit: limitNum,
      totalRecords: total,
      hasNext: pageNum < totalPages,
      hasPrev: pageNum > 1
    }
  });
});

/**
 * @swagger
 * /auth/admin/users/{userId}/status:
 *   patch:
 *     summary: Update user status (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [active, suspended, deactivated]
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: User status updated successfully
 */
export const updateUserStatus = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { status, reason } = req.body;
  const ip = getClientIP(req);

  const user = await User.findById(userId);
  if (!user) {
    return sendErrorResponse(res, HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  const oldStatus = user.accountStatus;
  user.accountStatus = status;

  if (status === 'suspended' || status === 'deactivated') {
    user.deactivatedAt = new Date();
    user.deactivationReason = reason;
    
    // Revoke all user tokens
    await RefreshToken.revokeAllUserTokens(userId, ip, 'admin_action');
  } else if (status === 'active') {
    user.deactivatedAt = undefined;
    user.deactivationReason = undefined;
  }

  await user.save();

  logUserAction(req.user._id, 'admin_user_status_updated', {
    targetUserId: userId,
    oldStatus,
    newStatus: status,
    reason,
    ip
  });

  sendSuccessResponse(res, HTTP_STATUS.OK, 'User status updated successfully', {
    user: authService.sanitizeUser(user)
  });
});

/**
 * @swagger
 * /auth/admin/users/{userId}/role:
 *   patch:
 *     summary: Update user role (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - role
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [user, moderator, admin]
 *     responses:
 *       200:
 *         description: User role updated successfully
 */
export const updateUserRole = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { role } = req.body;
  const ip = getClientIP(req);

  if (!Object.values(USER_ROLES).includes(role)) {
    return sendErrorResponse(res, HTTP_STATUS.BAD_REQUEST, 'Invalid role specified');
  }

  const user = await User.findById(userId);
  if (!user) {
    return sendErrorResponse(res, HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  const oldRole = user.role;
  user.role = role;
  await user.save();

  logUserAction(req.user._id, 'admin_user_role_updated', {
    targetUserId: userId,
    oldRole,
    newRole: role,
    ip
  });

  sendSuccessResponse(res, HTTP_STATUS.OK, 'User role updated successfully', {
    user: authService.sanitizeUser(user)
  });
});

/**
 * @swagger
 * /auth/admin/users/{userId}:
 *   delete:
 *     summary: Delete user (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User deleted successfully
 */
export const deleteUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const ip = getClientIP(req);

  if (userId === req.user._id.toString()) {
    return sendErrorResponse(res, HTTP_STATUS.BAD_REQUEST, 'Cannot delete your own account');
  }

  const user = await User.findById(userId);
  if (!user) {
    return sendErrorResponse(res, HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  // Revoke all user tokens
  await RefreshToken.revokeAllUserTokens(userId, ip, 'user_deleted');

  // Delete user
  await User.findByIdAndDelete(userId);

  logUserAction(req.user._id, 'admin_user_deleted', {
    deletedUserId: userId,
    deletedUserEmail: user.email,
    ip
  });

  sendSuccessResponse(res, HTTP_STATUS.OK, 'User deleted successfully');
});

/**
 * @swagger
 * /auth/admin/stats:
 *   get:
 *     summary: Get authentication statistics (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 */
export const getAuthStats = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    activeUsers,
    pendingUsers,
    suspendedUsers,
    usersToday,
    usersThisWeek,
    usersThisMonth,
    activeSessions,
    users2FA
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ accountStatus: 'active' }),
    User.countDocuments({ accountStatus: 'pending' }),
    User.countDocuments({ accountStatus: 'suspended' }),
    User.countDocuments({
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0))
      }
    }),
    User.countDocuments({
      createdAt: {
        $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      }
    }),
    User.countDocuments({
      createdAt: {
        $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      }
    }),
    RefreshToken.countDocuments({
      isActive: true,
      expiresAt: { $gt: new Date() }
    }),
    User.countDocuments({ twoFactorEnabled: true })
  ]);

  const stats = {
    users: {
      total: totalUsers,
      active: activeUsers,
      pending: pendingUsers,
      suspended: suspendedUsers,
      with2FA: users2FA
    },
    registrations: {
      today: usersToday,
      thisWeek: usersThisWeek,
      thisMonth: usersThisMonth
    },
    sessions: {
      active: activeSessions
    }
  };

  sendSuccessResponse(res, HTTP_STATUS.OK, 'Statistics retrieved successfully', stats);
});

// Utility Controllers

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Get current user info
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user information
 */
export const getCurrentUser = asyncHandler(async (req, res) => {
  const user = authService.sanitizeUser(req.user);
  const sessions = await RefreshToken.countDocuments({
    user: req.user._id,
    isActive: true,
    expiresAt: { $gt: new Date() }
  });

  sendSuccessResponse(res, HTTP_STATUS.OK, 'User information retrieved', {
    user,
    activeSessions: sessions
  });
});

/**
 * @swagger
 * /auth/deactivate:
 *   post:
 *     summary: Deactivate account
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - password
 *               - reason
 *             properties:
 *               password:
 *                 type: string
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Account deactivated successfully
 */
export const deactivateAccount = asyncHandler(async (req, res) => {
  const { password, reason } = req.body;
  const ip = getClientIP(req);

  // Verify password
  const userWithPassword = await User.findById(req.user._id).select('+password');
  const isPasswordValid = await userWithPassword.comparePassword(password);

  if (!isPasswordValid) {
    return sendErrorResponse(res, HTTP_STATUS.BAD_REQUEST, 'Invalid password');
  }

  // Update user status
  const user = await User.findByIdAndUpdate(req.user._id, {
    accountStatus: 'deactivated',
    deactivatedAt: new Date(),
    deactivationReason: reason,
    isActive: false
  });

  // Revoke all tokens
  await RefreshToken.revokeAllUserTokens(req.user._id, ip, 'account_deactivated');

  logUserAction(req.user._id, 'account_deactivated', { reason, ip });

  sendSuccessResponse(res, HTTP_STATUS.OK, 'Account deactivated successfully');
});

/**
 * @swagger
 * /auth/check-email:
 *   post:
 *     summary: Check if email exists
 *     tags: [Utilities]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Email check result
 */
export const checkEmailExists = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email }).select('_id');
  
  sendSuccessResponse(res, HTTP_STATUS.OK, 'Email check completed', {
    exists: !!user,
    available: !user
  });
});