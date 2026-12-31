type Colour = [red: number, green: number, blue: number];

/** How well two colours, such as `#0B0B0C`, tell each other apart: from 1 to 21, as WCAG measures it. */
export const contrast = (one: string, other: string): number => between(read(one), read(other));

/** The same colour as close to the one behind it as it can be with at least that contrast. */
export function faded(colour: string, ground: string, least: number): string {
  const [from, to] = [read(ground), read(colour)];
  const steps = 100;
  for (let step = 1; step < steps; step++) {
    const quiet = mix(from, to, step / steps);
    if (between(quiet, from) >= least) return write(quiet);
  }
  return write(to);
}

/** What a view draws its shapes and its words with, by role. */
type Faded<Role extends string> = Record<'shape' | 'words', Record<Role, string>>;

/**
 * Each colour as it is while something else is selected: the shapes keep a contrast of 3:1 with the ground and the words
 * one of 4.5:1, as WCAG 2.2 AA asks, and the brand with it. The red fades less, because it has less to lose.
 */
export function fadedOn<Role extends string>(ground: string, colours: Record<Role, string>): Faded<Role> {
  const all = (least: number) =>
    Object.fromEntries(Object.entries<string>(colours).map(([role, colour]) => [role, faded(colour, ground, least)])) as Record<Role, string>;
  return { shape: all(3), words: all(4.5) };
}

/** Between two colours: 0 is the first one, and 1 the second. */
const mix = (one: Colour, other: Colour, part: number) => one.map((level, index) => Math.round(level + (other[index]! - level) * part)) as Colour;

function between(one: Colour, other: Colour): number {
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

function luminance(colour: Colour): number {
  const [red, green, blue] = colour.map((level) => {
    const part = level / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as Colour;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

const read = (colour: string) => [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16)) as Colour;

const write = (colour: Colour) => `#${colour.map((level) => level.toString(16).padStart(2, '0')).join('')}`;
