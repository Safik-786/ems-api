import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';
import { redisUtils } from '../config/redis.js';
import { verifyJWT, getClientIP } from '../utils/helpers.js';
import { CACHE_KEYS, USER_ROLES, HTTP_STATUS } from '../utils/constants.js';
import { logger, securityLogger } from '../utils/logger.js';

// Authenticate user with JWT
export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Access token is required'
      });
    }

    const token = authHeader.split(' ')[1];
    
    // Check if token is blacklisted
    const isBlacklisted = await redisUtils.exists(CACHE_KEYS.BLOCKED_TOKENS(token));
    if (isBlacklisted) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Token has been revoked'
      });
    }

    // Verify token
    const decoded = verifyJWT(token, process.env.JWT_ACCESS_SECRET);
    
    // Get user
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'User not found or inactive'
      });
    }

    // Check if password was changed after token was issued
    if (user.changedPasswordAfter(decoded.iat)) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Password was changed recently. Please login again.'
      });
    }

    // Check account status
    if (user.accountStatus !== 'active') {
      return res.status(HTTP_STATUS.FORBIDDEN).json({
        success: false,
        message: `Account is ${user.accountStatus}`
      });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Invalid access token'
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Access token has expired'
      });
    }

    logger.error('Authentication error:', error);
    return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Authentication failed'
    });
  }
};

// Optional authentication (doesn't fail if no token)
export const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  try {
    await authenticate(req, res, next);
  } catch (error) {
    // Continue without authentication
    next();
  }
};

// Authorize based on roles
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (!roles.includes(req.user.role)) {
      securityLogger.warn('Unauthorized access attempt', {
        userId: req.user._id,
        role: req.user.role,
        requiredRoles: roles,
        ip: getClientIP(req),
        userAgent: req.get('User-Agent')
      });

      return res.status(HTTP_STATUS.FORBIDDEN).json({
        success: false,
        message: 'Insufficient permissions'
      });
    }

    next();
  };
};

// Check if user is admin
export const isAdmin = authorize(USER_ROLES.ADMIN);

// Check if user is admin or moderator
export const isAdminOrModerator = authorize(USER_ROLES.ADMIN, USER_ROLES.MODERATOR);

// Ensure user owns the resource or is admin
export const ownershipOrAdmin = (getResourceUserId) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const resourceUserId = typeof getResourceUserId === 'function' 
      ? getResourceUserId(req) 
      : req.params.userId || req.user._id.toString();

    if (req.user.role === USER_ROLES.ADMIN || req.user._id.toString() === resourceUserId) {
      return next();
    }

    return res.status(HTTP_STATUS.FORBIDDEN).json({
      success: false,
      message: 'Access denied'
    });
  };
};

// Check if account is email verified
export const requireEmailVerification = (req, res, next) => {
  if (!req.user.isEmailVerified) {
    return res.status(HTTP_STATUS.FORBIDDEN).json({
      success: false,
      message: 'Email verification required',
      code: 'EMAIL_NOT_VERIFIED'
    });
  }
  next();
};

// Check if 2FA is required
export const require2FA = (req, res, next) => {
  if (req.user.twoFactorEnabled && !req.session?.twoFactorVerified) {
    return res.status(HTTP_STATUS.FORBIDDEN).json({
      success: false,
      message: 'Two-factor authentication required',
      code: 'TWO_FACTOR_REQUIRED'
    });
  }
  next();
};

// Validate refresh token
export const validateRefreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: 'Refresh token is required'
      });
    }

    // Find refresh token in database
    const tokenDoc = await RefreshToken.findOne({ 
      token: refreshToken,
      isActive: true 
    }).populate('user');

    if (!tokenDoc || !tokenDoc.isValid) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Invalid or expired refresh token'
      });
    }

    // Verify JWT structure
    try {
      verifyJWT(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch (error) {
      await tokenDoc.revoke(getClientIP(req), 'invalid_jwt');
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: 'Invalid refresh token format'
      });
    }

    req.refreshToken = tokenDoc;
    req.user = tokenDoc.user;
    next();
  } catch (error) {
    logger.error('Refresh token validation error:', error);
    return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Token validation failed'
    });
  }
};

// Device fingerprinting middleware
export const deviceFingerprint = (req, res, next) => {
  req.deviceFingerprint = {
    ip: getClientIP(req),
    userAgent: req.get('User-Agent'),
    acceptLanguage: req.get('Accept-Language'),
    acceptEncoding: req.get('Accept-Encoding')
  };
  next();
};

// Session tracking middleware
export const trackSession = async (req, res, next) => {
  if (req.user) {
    const sessionKey = CACHE_KEYS.USER_SESSIONS(req.user._id);
    const sessionData = {
      userId: req.user._id,
      ip: getClientIP(req),
      userAgent: req.get('User-Agent'),
      lastActivity: Date.now()
    };
    
    try {
      await redisUtils.setEx(sessionKey, sessionData, 24 * 60 * 60); // 24 hours
    } catch (error) {
      logger.error('Session tracking error:', error);
    }
  }
  next();
};

// Security headers middleware
export const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
};