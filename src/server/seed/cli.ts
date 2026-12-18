import fs from 'node:fs';
import path from 'node:path';
import { getRepositories } from '@/server/repositories';
import { resetAndSeedStore } from './reset';

// Load local env files when running standalone via `pnpm seed`
for (const filename of ['.env.local', '.env']) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (fs.existsSync(fullPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(fullPath);
  }
}

async function main() {
  const repos = await getRepositories({ skipAutoSeed: true });
  const summary = await resetAndSeedStore(repos);
  console.log('[MeetingLab Seed] Reset complete:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('[MeetingLab Seed] Failed:', err);
  process.exit(1);
});
