export const amounts = ['all', '30', '8'] as const;
export const minutesPerTurn = ['2', '4', '10'] as const;
export const lines = ['with', 'without'] as const;
const turns = ['on', 'off'] as const;

/** What a person chooses in the Galaxy, and is remembered in their browser. The zoom is not. */
export type GalaxyOptions = {
  /** All the Opportunities, or only the next ones. */
  amount: (typeof amounts)[number];
  minutes: (typeof minutesPerTurn)[number];
  /** Whether the curves of the Arms are drawn. */
  lines: (typeof lines)[number];
  /** Off when the person has stopped it. */
  turn: (typeof turns)[number];
};

export const firstOptions: GalaxyOptions = { amount: 'all', minutes: '2', lines: 'with', turn: 'on' };

/** The options as the browser keeps them: `8.2.with.off`. */
export const written = ({ amount, minutes, lines, turn }: GalaxyOptions): string => [amount, minutes, lines, turn].join('.');

/** What `written` wrote. Anyone can change what a browser keeps, so what is not understood counts as nothing. */
export function optionsFrom(kept: string | undefined): GalaxyOptions {
  const parts = (kept ?? '').split('.');
  const amount = amounts.find((one) => one === parts[0]);
  const minutes = minutesPerTurn.find((one) => one === parts[1]);
  const drawn = lines.find((one) => one === parts[2]);
  const turn = turns.find((one) => one === parts[3]);
  return amount && minutes && drawn && turn && parts.length === 4 ? { amount, minutes, lines: drawn, turn } : firstOptions;
}
