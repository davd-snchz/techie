import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    projects: [
      { test: { name: 'rules', include: ['src/rules/**/*.test.ts'] } },
      {
        test: {
          name: 'operations',
          include: ['src/{operations,mcp}/**/*.test.ts'],
          // Some live through months of days, and the computer may be running other checks too.
          testTimeout: 20_000,
          globalSetup: './tests/operations/postgres.ts',
        },
      },
    ],
  },
});
