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

export type AccessPlaces = {
  /** The domains of the sites that can receive it. */
  sites: string[];
  /** Whether a program on a device can. */
  onDevice: boolean;
  /** The domain where the AI describes itself, if it is not one of those. */
  describedAt: string | null;
};

/**
 * Where the access of a Connected AI can be. An AI chooses its name but not this, so it is what tells it from another
 * with the same name: it says every address that it gave and, if it describes itself at one, where it can change them.
 */
export function whereAccessGoes(clientId: string, redirectUris: string[]): AccessPlaces {
  const targets = redirectUris.map(accessTarget).filter((target) => target !== null);
  const sites = [...new Set(targets.flatMap((target) => (target.is === 'site' ? [target.domain] : [])))];
  const described = accessTarget(clientId);
  return {
    sites,
    onDevice: targets.some((target) => target.is === 'program'),
    describedAt: described?.is === 'site' && !sites.includes(described.domain) ? described.domain : null,
  };
}

const isThisDevice = (hostname: string) => /^(localhost|.+\.localhost|127(\.\d+){3}|\[::1\])$/.test(hostname);

const nameLength = 60;

/** The name that an AI gives itself, in one line and without marks that could hide or turn round what is near. */
export function nameOfAi(given: string | null | undefined): string | null {
  const name = (given ?? '').normalize('NFC').replace(/\s+/gu, ' ').replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, '').trim();
  const letters = Array.from(name);
  return letters.length > nameLength ? `${letters.slice(0, nameLength).join('')}…` : name || null;
}
