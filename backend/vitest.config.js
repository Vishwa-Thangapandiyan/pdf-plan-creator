import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Load the project's .env (for TEST_DATABASE_URL) the same way the server does.
const envFile = new URL('../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  test: {
    environment: 'node',
    // API tests talk to the real test database, so run the files one after another.
    fileParallelism: false,
  },
});
