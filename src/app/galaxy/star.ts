import type { Arm } from '@/rules/galaxy';
import type { DateName, DateSeen } from '@/rules/next-date';
import type { Shown } from '../(timeline)/opportunity-words';

/** A date of an Opportunity, which is a Star. */
export type StarDate = {
  /** What it is the date of, which gives it its shape. */
  name: DateName;
  daysLeft: number;
  urgent: boolean;
  /** How long is left, always with its verb. */
  count: string;
  /** The exact date, in words. */
  exact: string;
};

/** An Opportunity in the Galaxy, which at rest is only the Star of its Next Date. */
export type Star = Shown &
  StarDate & {
    arm: Arm;
    next: DateSeen;
    /** Its other dates still ahead, which appear when it is selected. */
    others: StarDate[];
  };

/** What has the keyboard: an Opportunity, by its `id`, or the Black Hole. */
export type Focused = { id: string } | 'hole';

/** Its dates still ahead, first the Next Date. */
export const datesIn = (star: Star): StarDate[] => [star, ...star.others];
