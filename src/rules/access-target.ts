/**
 * Where a Connected AI receives its access: a site, or a program on the device of the person. A site is told by its
 * domain. Any program can take the place of another on the same device, so it only counts if they have just started it.
 */
export type AccessTarget = { is: 'site'; domain: string } | { is: 'program'; address: string };

/** What a browser runs, reads or opens by itself. It is never a program that waits for an access. */
const ofTheBrowser = /^(javascript|data|vbscript|blob|file|filesystem|about|view-source|ftp|wss?|mailto):$/;

/** Reads the address that an AI gave to receive its access. */
export function accessTarget(redirectUri: string): AccessTarget | null {
  if (!URL.canParse(redirectUri)) return null;
  const { protocol, host, hostname } = new URL(redirectUri);
  if (protocol === 'https:' && !isThisDevice(hostname)) return { is: 'site', domain: host };
  // Anyone on the way could read it.
  if (protocol === 'http:' && !isThisDevice(hostname)) return null;
  if (ofTheBrowser.test(protocol)) return null;
  // Another scheme, such as `cursor:`, opens the program that has registered it on the device.
  return { is: 'program', address: host ? `${protocol}//${host}` : protocol };
}

const isThisDevice = (hostname: string) => /^(localhost|.+\.localhost|127(\.\d+){3}|\[::1\])$/.test(hostname);

const nameLength = 60;

/** The name that an AI gives itself, in one line and without marks that could hide or turn round what is near. */
export function nameOfAi(given: string | null | undefined): string | null {
  const name = (given ?? '').normalize('NFC').replace(/\s+/gu, ' ').replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, '').trim();
  const letters = Array.from(name);
  return letters.length > nameLength ? `${letters.slice(0, nameLength).join('')}…` : name || null;
}
