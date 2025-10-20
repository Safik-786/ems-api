
// src/services/cacheService.js
import redisClient from '../config/redis.js';

class CacheService {
  /**
   * Get value from cache
   */
  async get(key) {
    try {
      const value = await redisClient.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error(`Cache get error for key ${key}:`, error);
      return null;
    }
  }

  /**
   * Set value in cache with expiration
   */
  async set(key, value, ttl = 3600) {
    try {
      await redisClient.setex(key, ttl, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Cache set error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Delete key from cache
   */
  async del(key) {
    try {
      await redisClient.del(key);
      return true;
    } catch (error) {
      console.error(`Cache delete error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Delete multiple keys matching pattern
   */
  async delPattern(pattern) {
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(keys);
      }
      return true;
    } catch (error) {
      console.error(`Cache delete pattern error for ${pattern}:`, error);
      return false;
    }
  }

  /**
   * Cache tenant data
   */
  async cacheTenant(tenant) {
    const promises = [
      this.set(`tenant:${tenant._id}`, tenant, 3600),
      this.set(`tenant:subdomain:${tenant.subdomain}`, tenant, 3600)
    ];

    if (tenant.customDomain) {
      promises.push(
        this.set(`tenant:domain:${tenant.customDomain}`, tenant, 3600)
      );
    }

    await Promise.all(promises);
  }

  /**
   * Invalidate tenant cache
   */
  async invalidateTenant(tenantId) {
    await this.delPattern(`tenant:${tenantId}*`);
    await this.delPattern(`subscription:${tenantId}`);
  }

  /**
   * Cache subscription plans
   */
  async cachePlans(plans) {
    await this.set('plans:active', plans, 7200); // 2 hours
  }

  /**
   * Cache branding
   */
  async cacheBranding(tenantId, branding) {
    await this.set(`branding:${tenantId}`, branding, 3600);
  }

  /**
   * Increment rate limit counter
   */
  async incrementRateLimit(key, windowSeconds = 3600) {
    try {
      const current = await redisClient.incr(key);
      if (current === 1) {
        await redisClient.expire(key, windowSeconds);
      }
      return current;
    } catch (error) {
      console.error('Rate limit increment error:', error);
      return 0;
    }
  }

  /**
   * Check rate limit
   */
  async checkRateLimit(key, limit, windowSeconds = 3600) {
    try {
      const count = await this.incrementRateLimit(key, windowSeconds);
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        resetAt: Date.now() + windowSeconds * 1000
      };
    } catch (error) {
      console.error('Rate limit check error:', error);
      return { allowed: true, remaining: limit, resetAt: Date.now() };
    }
  }

  /**
   * Store session data
   */
  async setSession(sessionId, data, ttl = 86400) { // 24 hours
    await this.set(`session:${sessionId}`, data, ttl);
  }

  /**
   * Get session data
   */
  async getSession(sessionId) {
    return await this.get(`session:${sessionId}`);
  }

  /**
   * Delete session
   */
  async deleteSession(sessionId) {
    await this.del(`session:${sessionId}`);
  }
}

export default new CacheService();