import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    projects: [{ test: { name: 'rules', include: ['src/rules/**/*.test.ts'] } }],
  },
});
