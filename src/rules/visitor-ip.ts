import { BlockList, isIP, isIPv6 } from 'node:net';

/** The header that tells the rest of Techie the IP of the visitor. `src/server.ts` writes it on every request. */
export const visitorIpHeader = 'x-techie-visitor-ip';

/**
 * The address of a visitor. A proxy in front of Techie says it in a header, but so can anyone who reaches Techie
 * without going through it, so the header only counts when the connection comes from a known proxy.
 */
export function visitorIp(request: {
  /** The other end of the connection. */
  from: string;
  /** What the header says. In a list, each proxy adds at the end the address it saw. */
  said: string | string[] | undefined;
  /** Addresses, or ranges such as `10.0.0.0/8`. */
  proxies: readonly string[];
}): string {
  const from = request.from.replace(/^::ffff:(?=\d+\.)/i, '');
  if (!isIn(from, request.proxies)) return from;
  const said = [request.said].flat().join(',').split(',').at(-1)!.trim();
  return isIP(said) ? said : from;
}

function isIn(ip: string, ranges: readonly string[]): boolean {
  const family = (address: string) => (isIPv6(address) ? 'ipv6' : 'ipv4');
  const list = new BlockList();
  for (const range of ranges) {
    const [address = '', bits] = range.split('/');
    if (bits) list.addSubnet(address, Number(bits), family(address));
    else list.addAddress(address, family(address));
  }
  return isIP(ip) > 0 && list.check(ip, family(ip));
}
