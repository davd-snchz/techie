/**
 * The time zone a browser says it is in. A few give none, or one that does not exist: then it is UTC,
 * and the person can change it.
 */
export function timeZoneOrUtc(given: unknown): string {
  // An offset such as `+02:00` is valid too, but it does not follow the clock changes.
  if (typeof given !== 'string' || !/^[A-Za-z]/.test(given)) return 'UTC';
  try {
    return new Intl.DateTimeFormat('en', { timeZone: given }).resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}
