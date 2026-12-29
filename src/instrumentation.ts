/**
 * Only with `FAKE_GOOGLE_INTERNAL_URL`: sends the two calls that Better Auth makes to Google to the
 * pretend one, so its own Google code runs unchanged.
 */
export function register() {
  const fake = process.env.FAKE_GOOGLE_INTERNAL_URL;
  if (!fake) return;
  const moved: Record<string, string> = {
    'https://oauth2.googleapis.com/token': `${fake}/token`,
    'https://www.googleapis.com/oauth2/v3/certs': `${fake}/certs`,
  };
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const address = input instanceof Request ? input.url : String(input);
    return real(moved[address] ?? input, init);
  };
  console.warn('LAB: Google is a pretend one.');
}
