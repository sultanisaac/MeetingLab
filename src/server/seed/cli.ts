import { getRepositories } from '@/server/repositories';
import { resetAndSeedStore } from './reset';

async function main() {
  const repos = await getRepositories({ skipAutoSeed: true });
  const summary = await resetAndSeedStore(repos);
  console.log('[MeetingLab Seed] Reset complete:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('[MeetingLab Seed] Failed:', err);
  process.exit(1);
});

