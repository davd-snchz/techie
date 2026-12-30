/** The languages Techie speaks. */
export const languages = ['en', 'es'] as const;
export type Language = (typeof languages)[number];

export function isLanguage(value: unknown): value is Language {
  return languages.some((language) => language === value);
}

/** The language for a browser, from its `Accept-Language` header: the first one it asks for that Techie speaks, or English. */
export function preferredLanguage(acceptLanguage: string): Language {
  const asked = acceptLanguage
    .split(',')
    .map((entry) => {
      const [tag = '', ...parameters] = entry.trim().toLowerCase().split(/\s*;\s*/);
      const quality = parameters.find((parameter) => parameter.startsWith('q='));
      return { language: tag.split('-')[0], quality: quality ? Number(quality.slice(2)) : 1 };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality);

  return asked.map(({ language }) => language).find(isLanguage) ?? 'en';
}

/** The address of the landing in a language, which is the same for everyone. */
export const landingPath = (language: Language): `/${Language}` => `/${language}`;

/** The language of the landing that is at an address, or nothing if it is another page. */
export function languageOfLanding(address: string): Language | null {
  const [path] = address.split('?');
  return languages.find((language) => landingPath(language) === path) ?? null;
}
