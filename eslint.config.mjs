import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

const aColour = '/^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\\(.*)$/i';
const useAToken = 'Colours come from brand/tokens.json. Use a role, such as var(--role-text).';

const noColours = [
  { selector: `Literal[value=${aColour}]`, message: useAToken },
  { selector: `TemplateElement[value.raw=${aColour}]`, message: useAToken },
];
const noRealClock = [
  {
    selector: 'NewExpression[callee.name="Date"][arguments.length=0], CallExpression[callee.object.name="Date"][callee.property.name="now"]',
    message: 'The clock is always given. An edge asks src/clock.ts and passes the moment on.',
  },
];

const layer = (files, patterns, message) => ({
  files,
  ignores: ['**/*.test.ts'],
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }] },
});

export default defineConfig([
  globalIgnores(['.next/**', '.claude/**', 'next-env.d.ts', 'brand/**', 'playwright-report/**', 'test-results/**']),
  ...nextVitals,
  ...nextTypescript,
  { files: ['src/**/*.{ts,tsx}'], rules: { 'no-restricted-syntax': ['error', ...noColours, ...noRealClock] } },
  { files: ['src/clock.ts'], rules: { 'no-restricted-syntax': ['error', ...noColours] } },
  layer(
    ['src/rules/**/*.ts'],
    ['@/*', '../*', 'next', 'next/*', 'next-intl', 'next-intl/*', 'react', 'drizzle-orm', 'drizzle-orm/*', 'pg'],
    'Rules are pure: they only know other rules.',
  ),
  layer(
    ['src/operations/**/*.ts'],
    ['@/app/*', '@/i18n/*', '@/clock', '@/database/app', '@/auth/app', '@/mail/*', 'next', 'next/*', 'next-intl', 'next-intl/*', 'react'],
    'Operations do not know the edges: whoever calls them gives them what they need.',
  ),
]);
