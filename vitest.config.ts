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
          globalSetup: './tests/operations/postgres.ts',
        },
      },
    ],
  },
});
