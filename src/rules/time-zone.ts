/** A time zone as Techie keeps it, or nothing if there is none with that name. */
export function timeZone(given: unknown): string | null {
  // An offset such as `+02:00` is valid too, but it does not follow the clock changes.
  if (typeof given !== 'string' || !/^[A-Za-z]/.test(given)) return null;
  try {
    return new Intl.DateTimeFormat('en', { timeZone: given }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

/**
 * The time zone a browser says it is in. A few give none, or one that does not exist: then it is UTC,
 * and the person can change it.
 */
export function timeZoneOrUtc(given: unknown): string {
  return timeZone(given) ?? 'UTC';
}

/** The zone of a device, if it is not the one of the account and the person has not declined it. */
export function timeZoneToOffer(
  device: string | null,
  person: { timeZone: string; declinedTimeZones: string[] },
): string | null {
  const zone = timeZone(device);
  // A zone can have two names, and each browser prefers one: both sides go through `timeZone`.
  return [person.timeZone, ...person.declinedTimeZones].some((known) => timeZone(known) === zone) ? null : zone;
}

/** Cities that `Intl` still calls by an old name. */
const newNames: Record<string, string> = {
  Calcutta: 'Kolkata',
  Godthab: 'Nuuk',
  Katmandu: 'Kathmandu',
  Kiev: 'Kyiv',
  Rangoon: 'Yangon',
  Saigon: 'Ho Chi Minh',
};

/** The last zone where a day ends. "Anywhere on Earth" means that it is still that day somewhere. */
export const anywhereOnEarth = 'Etc/GMT+12';

/** The place a time zone is named after: `America/New_York` is "New York". */
export function placeOf(zone: string): string {
  const names = zone.split('/');
  const places = names.length > 1 ? names.slice(1) : names;
  return places
    .map((name) => newNames[name] ?? name.replaceAll('_', ' '))
    .reverse()
    .join(', ');
}

/** Every time zone a person can choose, by region. The ones they have already chosen are always there. */
export function timeZones(...chosen: string[]): { region: string; zones: string[] }[] {
  const regions = new Map<string, string[]>();
  for (const zone of new Set([...Intl.supportedValuesOf('timeZone'), 'UTC', ...chosen])) {
    const region = zone.split('/')[0]!;
    regions.set(region, [...(regions.get(region) ?? []), zone]);
  }
  return [...regions]
    .map(([region, zones]) => ({ region, zones: zones.sort((a, b) => placeOf(a).localeCompare(placeOf(b), 'en')) }))
    .sort((a, b) => a.region.localeCompare(b.region, 'en'));
}
