/** The values of `brand/tokens.json` that the drawing uses, as they are on its surface: by day or at night. */
export type Look = {
  colours: { ground: string; text: string; muted: string; line: string; urgent: string };
  fonts: { name: string; count: string; arm: string; distance: string };
  hairline: number;
  outline: number;
  /** From the closest to the furthest: up to how many days, and how far the points of the Star reach. */
  steps: { days: number; reach: number }[];
  /** How many days are the last week of a date, when its Star is richer. */
  week: number;
};

export function readLook(element: Element): Look {
  const style = getComputedStyle(element);
  const token = (name: string) => style.getPropertyValue(`--${name}`).trim();
  const size = (name: string) => Number.parseFloat(token(name));
  // A canvas knows no percentages: `semi-expanded` is its word for the width of the bold display font.
  const display = (pixels: number) => `semi-expanded ${token('font-weight-bold')} ${pixels}px ${token('font-family-display')}`;
  const mono = `${pixelsOf(size('font-size-meta'))} ${token('font-family-mono')}`;
  const step = (name: string) => ({ days: size(`time-${name}-max-days`) || Infinity, reach: size(`time-${name}-star`) / 2 });

  return {
    colours: {
      ground: token('role-bg'),
      text: token('role-text'),
      muted: token('role-text-muted'),
      line: token('role-border'),
      urgent: token('role-urgent'),
    },
    fonts: { name: display(size('font-size-body-s')), count: mono, arm: display(size('font-size-meta')), distance: mono },
    hairline: size('border-hairline'),
    outline: size('border-outline'),
    steps: ['now', 'week', 'month', 'far'].map(step),
    week: size('time-week-max-days'),
  };
}

const pixelsOf = (pixels: number) => `${pixels}px`;

/** How far the points of a Star reach. It shrinks with the time left. */
export const reachOf = (daysLeft: number, { steps }: Look): number => (steps.find(({ days }) => daysLeft <= days) ?? steps.at(-1)!).reach;
