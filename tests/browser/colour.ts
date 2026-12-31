/** `#0B0B0C` as the browser says it: `rgb(11, 11, 12)`. */
export function rgb(hex: string): string {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(', ')})`;
}

/** And back: `rgb(11, 11, 12)` as `#0b0b0c`. */
export function hex(colour: string): string {
  return `#${colour.match(/\d+/g)!.slice(0, 3).map((level) => Number(level).toString(16).padStart(2, '0')).join('')}`;
}
