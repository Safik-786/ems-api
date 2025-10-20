
// redisClient.js
import { createClient } from "redis";
import { logger } from "../utils/logger.js";

let redisClient = null;

const connectRedis = async () => {
  try {
    redisClient = createClient({
      url: process.env.UPSTASH_REDIS_URL, // full rediss:// URL from Upstash
      socket: {
        tls: true,
        rejectUnauthorized: false, // for avoiding cert issues
      },
    });

    // Event listeners
    redisClient.on("error", (err) => {
      logger.error("❌ Redis Client Error:", err);
    });

    redisClient.on("connect", () => {
      logger.info("🔌 Redis client connected");
    });

    redisClient.on("ready", () => {
      logger.info("✅ Redis client ready");
    });

    redisClient.on("end", () => {
      logger.info("🔴 Redis client disconnected");
    });

    await redisClient.connect();

    // Test connection
    const pong = await redisClient.ping();
    logger.info(`Redis connected successfully: ${pong}`);
  } catch (error) {
    logger.error("Redis connection failed:", error);
    process.exit(1);
  }
};

// Utility functions
export const redisUtils = {
  setEx: async (key, value, expireInSeconds) => {
    try {
      await redisClient.setEx(key, expireInSeconds, JSON.stringify(value));
    } catch (error) {
      logger.error("Redis setEx error:", error);
      throw error;
    }
  },
  get: async (key) => {
    try {
      const value = await redisClient.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error("Redis get error:", error);
      throw error;
    }
  },
  del: async (key) => {
    try {
      await redisClient.del(key);
    } catch (error) {
      logger.error("Redis del error:", error);
      throw error;
    }
  },
  exists: async (key) => {
    try {
      return await redisClient.exists(key);
    } catch (error) {
      logger.error("Redis exists error:", error);
      throw error;
    }
  },
  incr: async (key) => {
    try {
      return await redisClient.incr(key);
    } catch (error) {
      logger.error("Redis incr error:", error);
      throw error;
    }
  },
  expire: async (key, seconds) => {
    try {
      await redisClient.expire(key, seconds);
    } catch (error) {
      logger.error("Redis expire error:", error);
      throw error;
    }
  },
  ttl: async (key) => {
    try {
      return await redisClient.ttl(key);
    } catch (error) {
      logger.error("Redis ttl error:", error);
      throw error;
    }
  },
};

export { redisClient };
export default connectRedis;
