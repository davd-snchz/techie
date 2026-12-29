/** One address of plain letters, as a browser accepts it in its email field, with a dot in its domain. */
const oneAddress = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;

/** An email as Techie keeps and compares it, or nothing if it is not one address. */
export function emailAddress(written: string): string | null {
  const address = written.trim().toLowerCase();
  return address.length <= 254 && oneAddress.test(address) ? address : null;
}
