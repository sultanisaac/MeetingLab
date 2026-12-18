import { getAppConfig } from '@/server/config';
import { resetAndSeedStore } from '@/server/seed/reset';
import type { MeetingLabRepositories } from './interfaces';
import { createMemoryRepositories } from './store-memory';
import { createRedisRepositories } from './store-redis';

const globalForRepos = globalThis as unknown as {
  __meetingLabRepos?: MeetingLabRepositories;
  __meetingLabSeedPromise?: Promise<void> | null;
  __meetingLabSeededCheckedAt?: number;
};

const SEED_CHECK_CACHE_MS = 60_000;

/**
 * Returns the active MeetingLab repository facade:
 * - Uses Upstash Redis whenever KV_REST_API_* or UPSTASH_REDIS_REST_* env vars are present.
 * - Falls back automatically to an in-memory repository for zero-config local execution.
 * - Auto-seeds demo data lazily if the store is empty.
 */
export async function getRepositories(opts?: {
  skipAutoSeed?: boolean;
}): Promise<MeetingLabRepositories> {
  if (!globalForRepos.__meetingLabRepos) {
    const config = getAppConfig();
    globalForRepos.__meetingLabRepos = config.useRedis
      ? createRedisRepositories()
      : createMemoryRepositories(false);
  }

  const repos = globalForRepos.__meetingLabRepos;

  if (!opts?.skipAutoSeed) {
    const now = Date.now();
    const recentlyVerified =
      typeof globalForRepos.__meetingLabSeededCheckedAt === 'number' &&
      now - globalForRepos.__meetingLabSeededCheckedAt < SEED_CHECK_CACHE_MS;

    if (!recentlyVerified) {
      const seeded = await repos.isSeeded();
      if (seeded) {
        globalForRepos.__meetingLabSeededCheckedAt = now;
      } else {
        if (!globalForRepos.__meetingLabSeedPromise) {
          globalForRepos.__meetingLabSeedPromise = resetAndSeedStore(repos)
            .then(() => {
              globalForRepos.__meetingLabSeededCheckedAt = Date.now();
            })
            .finally(() => {
              globalForRepos.__meetingLabSeedPromise = null;
            });
        }
        await globalForRepos.__meetingLabSeedPromise;
      }
    }
  }

  return repos;
}

