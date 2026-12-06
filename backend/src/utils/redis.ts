import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

/** Whether Redis is available. Other modules should check this before using Redis. */
export let redisAvailable = false;

const commonOptions = {
  maxRetriesPerRequest: 1,
  retryStrategy(times: number) {
    if (times > 3) {
      // Stop retrying after 3 attempts — Redis is not available
      return null;
    }
    return Math.min(times * 500, 3000);
  },
  lazyConnect: true,
  enableOfflineQueue: false,
};

/**
 * Main Redis client for get/set operations.
 */
export const redis = new Redis(REDIS_URL, commonOptions);

/**
 * Redis client for publishing messages (pub/sub).
 */
export const redisPub = new Redis(REDIS_URL, commonOptions);

/**
 * Redis client for subscribing to messages (pub/sub).
 */
export const redisSub = new Redis(REDIS_URL, commonOptions);

// ─── Suppress unhandled error events ─────────────────────────────────
// Without these handlers, ioredis will throw unhandled errors when Redis
// is not running, crashing the server.

redis.on("error", (err) => {
  if (redisAvailable) {
    console.warn("⚠️ Redis error:", err.message);
  }
  redisAvailable = false;
});

redisPub.on("error", () => {
  // Silently handle — main redis client logs the warning
});

redisSub.on("error", () => {
  // Silently handle — main redis client logs the warning
});

// ─── Connect ─────────────────────────────────────────────────────────

async function connectRedis() {
  try {
    await Promise.all([redis.connect(), redisPub.connect(), redisSub.connect()]);
    redisAvailable = true;
    console.log("🔴 Redis connected successfully");
  } catch {
    redisAvailable = false;
    console.warn("⚠️ Redis not available — app will run without caching. Install Redis or set REDIS_URL to enable.");
  }
}

connectRedis();

export default redis;

