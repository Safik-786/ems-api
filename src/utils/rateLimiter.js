
// src/utils/rateLimiter.js
import cacheService from '../services/cacheService.js';

/**
 * Rate limiting middleware using Redis
 */
export const rateLimiter = (options = {}) => {
  const {
    windowMs = 60000, // 1 minute
    max = 100, // 100 requests per window
    keyGenerator = (req) => req.ip,
    skipSuccessfulRequests = false
  } = options;

  return async (req, res, next) => {
    try {
      const key = `ratelimit:${keyGenerator(req)}`;
      const windowSeconds = Math.floor(windowMs / 1000);

      const result = await cacheService.checkRateLimit(
        key,
        max,
        windowSeconds
      );

      res.setHeader('X-RateLimit-Limit', max);
      res.setHeader('X-RateLimit-Remaining', result.remaining);
      res.setHeader('X-RateLimit-Reset', new Date(result.resetAt).toISOString());

      if (!result.allowed) {
        return res.status(429).json({
          success: false,
          message: 'Too many requests, please try again later',
          errors: [`Rate limit exceeded. Try again at ${new Date(result.resetAt).toISOString()}`]
        });
      }

      next();
    } catch (error) {
      console.error('Rate limiter error:', error);
      next(); // Fail open - don't block requests if rate limiter fails
    }
  };
};

// Example usage in routes:
/*
import { rateLimiter } from '../utils/rateLimiter.js';

// Apply to all auth routes
router.use('/auth', rateLimiter({ max: 5, windowMs: 60000 }));

// Apply to specific route
router.post('/login', 
  rateLimiter({ max: 5, windowMs: 300000 }), // 5 attempts per 5 minutes
  loginController
);
*/
