export type Surface = 'day' | 'night';

/** What a person can choose. `by-view` leaves it to each view. */
export const dayOrNightChoices = ['by-view', 'day', 'night'] as const;
export type DayOrNight = (typeof dayOrNightChoices)[number];

export function isDayOrNight(value: unknown): value is DayOrNight {
  return dayOrNightChoices.some((choice) => choice === value);
}

/** How a view is drawn for a person. `ofTheView` is its own: night for the Galaxy, and day for everything else. */
export function surfaceOf(chosen: DayOrNight, ofTheView: Surface): Surface {
  return chosen === 'by-view' ? ofTheView : chosen;
}
