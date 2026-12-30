import { amounts, asKept } from './kept-options';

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
export const { written, optionsFrom } = asKept<GalaxyOptions>({ amount: amounts, minutes: minutesPerTurn, lines, turn: turns }, firstOptions);
