/** `#0B0B0C` as the browser says it: `rgb(11, 11, 12)`. */
export function rgb(hex: string): string {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(', ')})`;
}

/** The other way round. */
export function hex(rgb: string): string {
  return `#${rgb.match(/\d+/g)!.slice(0, 3).map((channel) => Number(channel).toString(16).padStart(2, '0')).join('')}`;
}
