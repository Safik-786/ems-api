
import rateLimit from 'express-rate-limit';
import { redisUtils } from '../config/redis.js';
import { getClientIP } from '../utils/helpers.js';
import { RATE_LIMITS, HTTP_STATUS } from '../utils/constants.js';
import { securityLogger } from '../utils/logger.js';

// Custom store using Redis
class RedisStore {
  constructor(prefix = 'rate_limit:') {
    this.prefix = prefix;
  }

  async increment(key) {
    const fullKey = this.prefix + key;
    try {
      const current = await redisUtils.incr(fullKey);
      if (current === 1) {
        await redisUtils.expire(fullKey, 900); // 15 minutes default
      }
      return {
        totalHits: current,
        resetTime: new Date(Date.now() + (900 * 1000))
      };
    } catch (error) {
      throw error;
    }
  }

  async decrement(key) {
    const fullKey = this.prefix + key;
    try {
      const current = await redisUtils.get(fullKey);
      if (current && current > 0) {
        await redisUtils.setEx(fullKey, current - 1, 900);
      }
    } catch (error) {
      console.error('Redis decrement error:', error);
    }
  }

  async resetKey(key) {
    const fullKey = this.prefix + key;
    try {
      await redisUtils.del(fullKey);
    } catch (error) {
      console.error('Redis reset error:', error);
    }
  }
}

// General rate limiter
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  store: new RedisStore('general:'),
  keyGenerator: (req) => getClientIP(req),
  handler: (req, res) => {
    securityLogger.warn('Rate limit exceeded', {
      ip: getClientIP(req),
      userAgent: req.get('User-Agent'),
      endpoint: req.path
    });

    res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      success: false,
      message: 'Too many requests, please try again later',
      retryAfter: Math.ceil(req.rateLimit.resetTime / 1000)
    });
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Login rate limiter
export const loginLimiter = rateLimit({
  windowMs: RATE_LIMITS.LOGIN.windowMs,
  max: RATE_LIMITS.LOGIN.max,
  store: new RedisStore('login:'),
  keyGenerator: (req) => {
    // Rate limit by IP and email combination for more precision
    const ip = getClientIP(req);
    const email = req.body.email || 'unknown';
    return `${ip}:${email}`;
  },
  handler: (req, res) => {
    securityLogger.warn('Login rate limit exceeded', {
      ip: getClientIP(req),
      email: req.body.email,
      userAgent: req.get('User-Agent')
    });

    res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      success: false,
      message: 'Too many login attempts, please try again later',
      retryAfter: Math.ceil(req.rateLimit.resetTime / 1000)
    });
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Registration rate limiter
export const registerLimiter = rateLimit({
  windowMs: RATE_LIMITS.REGISTER.windowMs,
  max: RATE_LIMITS.REGISTER.max,
  store: new RedisStore('register:'),
  keyGenerator: (req) => getClientIP(req),
  handler: (req, res) => {
    securityLogger.warn('Registration rate limit exceeded', {
      ip: getClientIP(req),
      email: req.body.email,
      userAgent: req.get('User-Agent')
    });

    res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      success: false,
      message: 'Too many registration attempts, please try again later',
      retryAfter: Math.ceil(req.rateLimit.resetTime / 1000)
    });
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Password reset rate limiter
export const passwordResetLimiter = rateLimit({
  windowMs: RATE_LIMITS.PASSWORD_RESET.windowMs,
  max: RATE_LIMITS.PASSWORD_RESET.max,
  store: new RedisStore('password_reset:'),
  keyGenerator: (req) => {
    const ip = getClientIP(req);
    const email = req.body.email || 'unknown';
    return `${ip}:${email}`;
  },
  handler: (req, res) => {
    securityLogger.warn('Password reset rate limit exceeded', {
      ip: getClientIP(req),
      email: req.body.email,
      userAgent: req.get('User-Agent')
    });

    res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      success: false,
      message: 'Too many password reset attempts, please try again later',
      retryAfter: Math.ceil(req.rateLimit.resetTime / 1000)
    });
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Email verification rate limiter
export const emailVerificationLimiter = rateLimit({
  windowMs: RATE_LIMITS.EMAIL_VERIFICATION.windowMs,
  max: RATE_LIMITS.EMAIL_VERIFICATION.max,
  store: new RedisStore('email_verification:'),
  keyGenerator: (req) => {
    const ip = getClientIP(req);
    const email = req.body.email || req.user?.email || 'unknown';
    return `${ip}:${email}`;
  },
  handler: (req, res) => {
    securityLogger.warn('Email verification rate limit exceeded', {
      ip: getClientIP(req),
      email: req.body.email || req.user?.email,
      userAgent: req.get('User-Agent')
    });

    res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      success: false,
      message: 'Too many verification email requests, please try again later',
      retryAfter: Math.ceil(req.rateLimit.resetTime / 1000)
    });
  },
  standardHeaders: true,
  legacyHeaders: false
});

// 2FA rate limiter
export const twoFactorLimiter = rateLimit({
  windowMs: RATE_LIMITS.TWO_FACTOR.windowMs,
  max: RATE_LIMITS.TWO_FACTOR.max,
  store: new RedisStore('2fa:'),
  keyGenerator: (req) => {
    const ip = getClientIP(req);
    const userId = req.user?._id || 'anonymous';
    return `${ip}:${userId}`;
  },
  handler: (req, res) => {
    securityLogger.warn('2FA rate limit exceeded', {
      ip: getClientIP(req),
      userId: req.user?._id,
      userAgent: req.get('User-Agent')
    });

    res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      success: false,
      message: 'Too many 2FA attempts, please try again later',
      retryAfter: Math.ceil(req.rateLimit.resetTime / 1000)
    });
  },
  standardHeaders: true,
  legacyHeaders: false
});

// API rate limiter for authenticated users
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: (req) => {
    // Different limits based on user role
    if (req.user?.role === 'admin') return 1000;
    if (req.user?.role === 'moderator') return 500;
    return 200; // regular users
  },
  store: new RedisStore('api:'),
  keyGenerator: (req) => req.user?._id?.toString() || getClientIP(req),
  handler: (req, res) => {
    securityLogger.warn('API rate limit exceeded', {
      ip: getClientIP(req),
      userId: req.user?._id,
      role: req.user?.role,
      endpoint: req.path,
      userAgent: req.get('User-Agent')
    });

    res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      success: false,
      message: 'API rate limit exceeded, please try again later',
      retryAfter: Math.ceil(req.rateLimit.resetTime / 1000)
    });
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Create dynamic rate limiter
export const createRateLimiter = (options = {}) => {
  const {
    windowMs = 15 * 60 * 1000,
    max = 100,
    keyPrefix = 'custom:',
    keyGenerator,
    message = 'Too many requests'
  } = options;

  return rateLimit({
    windowMs,
    max,
    store: new RedisStore(keyPrefix),
    keyGenerator: keyGenerator || ((req) => getClientIP(req)),
    handler: (req, res) => {
      securityLogger.warn('Custom rate limit exceeded', {
        ip: getClientIP(req),
        endpoint: req.path,
        userAgent: req.get('User-Agent')
      });

      res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
        success: false,
        message,
        retryAfter: Math.ceil(req.rateLimit.resetTime / 1000)
      });
    },
    standardHeaders: true,
    legacyHeaders: false
  });
};
