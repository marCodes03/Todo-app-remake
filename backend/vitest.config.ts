import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The suites share one Postgres database, so run test files one after another.
    fileParallelism: false,
  },
});
