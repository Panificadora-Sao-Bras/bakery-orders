import { config } from 'dotenv';
import { defineConfig } from 'vitest/config';

// Same .env as the API and Prisma (an existing DATABASE_URL, e.g. in CI, wins over the file).
config({ path: '../../.env' });

export default defineConfig({
  test: { include: ['src/**/*.spec.ts'], testTimeout: 20_000 },
});
