import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { getAppConfig } from '@/server/config';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

const memoryBuckets = new Map<string, { count: number; resetAtMs: number }>();

let redisAuthLimiter: Ratelimit | null = null;
let redisFormLimiter: Ratelimit | null = null;

function getUpstashLimiter(bucket: 'auth' | 'form'): Ratelimit | null {
  const config = getAppConfig();
  if (!config.useRedis) return null;

  if (bucket === 'auth') {
    if (!redisAuthLimiter) {
      redisAuthLimiter = new Ratelimit({
        redis: Redis.fromEnv(),
        limiter: Ratelimit.slidingWindow(20, '1 m'),
        prefix: 'meetinglab:rl:auth',
      });
    }
    return redisAuthLimiter;
  }

  if (!redisFormLimiter) {
    redisFormLimiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(15, '1 m'),
      prefix: 'meetinglab:rl:form',
    });
  }
  return redisFormLimiter;
}

/**
 * Rate-limits auth & public form mutations using @upstash/ratelimit when Redis is configured,
 * falling back to an in-memory sliding window when running zero-config locally.
 */
export async function checkRateLimit(
  bucket: 'auth' | 'form',
  identifier: string,
): Promise<RateLimitResult> {
  const upstash = getUpstashLimiter(bucket);
  if (upstash) {
    try {
      const res = await upstash.limit(identifier);
      return {
        allowed: res.success,
        remaining: res.remaining,
        resetAtMs: res.reset,
      };
    } catch {
      // Fail open to memory fallback if Redis hiccups in demo
    }
  }

  const limit = bucket === 'auth' ? 20 : 15;
  const windowMs = 60_000;
  const now = Date.now();
  const key = `${bucket}:${identifier}`;
  const current = memoryBuckets.get(key);

  if (!current || now >= current.resetAtMs) {
    const resetAtMs = now + windowMs;
    memoryBuckets.set(key, { count: 1, resetAtMs });
    return { allowed: true, remaining: limit - 1, resetAtMs };
  }

  if (current.count >= limit) {
    return { allowed: false, remaining: 0, resetAtMs: current.resetAtMs };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    resetAtMs: current.resetAtMs,
  };
}

