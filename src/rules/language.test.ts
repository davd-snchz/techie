import { expect, test } from 'vitest';
import { landingPath, languageOfLanding, preferredLanguage } from './language';

test.each([
  ['es', 'es'],
  ['es-MX,es;q=0.9,en;q=0.8', 'es'],
  ['ca,es;q=0.9,en;q=0.8', 'es'],
  ['en;q=0.5,es;q=0.9', 'es'],
  ['en-GB,en;q=0.9,es;q=0.8', 'en'],
  ['es;q=0,fr', 'en'],
  ['fr-FR,fr;q=0.9', 'en'],
  ['*', 'en'],
  ['', 'en'],
])('a browser that asks for "%s" reads Techie in %s', (acceptLanguage, language) => {
  expect(preferredLanguage(acceptLanguage)).toBe(language);
});

test.each([
  ['/en', 'en'],
  ['/es', 'es'],
  ['/es?from=a-link', 'es'],
  ['/', null],
  ['/espresso', null],
  ['/es/opportunities', null],
  ['/fr', null],
  ['/feed?q=/es', null],
])('the address %s is that of the landing in %s', (address, language) => {
  expect(languageOfLanding(address)).toBe(language);
});

test('each language has its own address for the landing', () => {
  expect(landingPath('en')).toBe('/en');
  expect(landingPath('es')).toBe('/es');
});
