import { faded } from '@/rules/contrast';
import { bezier, type Easing } from '@/rules/galaxy-fall';

/** The values of `brand/tokens.json` that the drawing uses, as they are on its surface: by day or at night. */
export type Look = {
  colours: { ground: string; text: string; muted: string; line: string; urgent: string; focus: string };
  /** The same ones while another Star is selected. */
  quiet: { shape: { text: string; urgent: string }; words: { text: string; muted: string; urgent: string } };
  fonts: { name: string; count: string; arm: string; distance: string; title: string };
  hairline: number;
  outline: number;
  /** The outline of what has the focus, and how far it is from it. */
  focus: { width: number; offset: number };
  /** From the closest to the furthest: up to how many days, and how far the points of the Star reach. */
  steps: { days: number; reach: number }[];
  /** How many days are the last week of a date, when its Star is richer. */
  week: number;
  /** How a Star falls into the Black Hole. */
  fall: { seconds: number; ease: Easing };
};

export function readLook(element: Element): Look {
  const style = getComputedStyle(element);
  const token = (name: string) => style.getPropertyValue(`--${name}`).trim();
  const size = (name: string) => Number.parseFloat(token(name));
  // A canvas knows no percentages: `semi-expanded` is its word for the width of the bold display font.
  const display = (pixels: number) => `semi-expanded ${token('font-weight-bold')} ${pixels}px ${token('font-family-display')}`;
  const mono = `${pixelsOf(size('font-size-meta'))} ${token('font-family-mono')}`;
  const step = (name: string) => ({ days: size(`time-${name}-max-days`) || Infinity, reach: size(`time-${name}-star`) / 2 });

  const [ground, text, muted, urgent] = ['bg', 'text', 'text-muted', 'urgent'].map((role) => token(`role-${role}`)) as [string, string, string, string];
  // As WCAG 2.2 AA asks, and the brand with it.
  const shape = (colour: string) => faded(colour, ground, 3);
  const words = (colour: string) => faded(colour, ground, 4.5);

  return {
    colours: {
      ground,
      text,
      muted,
      line: token('role-border'),
      urgent,
      focus: token('role-focus'),
    },
    quiet: { shape: { text: shape(text), urgent: shape(urgent) }, words: { text: words(text), muted: words(muted), urgent: words(urgent) } },
    fonts: { name: display(size('font-size-body-s')), count: mono, arm: display(size('font-size-meta')), distance: mono, title: display(size('font-size-body')) },
    hairline: size('border-hairline'),
    outline: size('border-outline'),
    focus: { width: size('border-focus'), offset: size('border-focus-offset') },
    steps: ['now', 'week', 'month', 'far'].map(step),
    week: size('time-week-max-days'),
    fall: { seconds: size('motion-swallow') / 1000, ease: bezier(token('motion-ease-fall').match(/[\d.]+/g)!.map(Number) as [number, number, number, number]) },
  };
}

const pixelsOf = (pixels: number) => `${pixels}px`;

/** How far the points of a Star reach. It shrinks with the time left. */
export const reachOf = (daysLeft: number, { steps }: Look): number => (steps.find(({ days }) => daysLeft <= days) ?? steps.at(-1)!).reach;
