import type { Arm } from '@/rules/galaxy';
import type { DateName } from '@/rules/next-date';

/** An Opportunity in the Galaxy, which at rest is only the Star of its Next Date. */
export type Star = {
  id: string;
  title: string;
  arm: Arm;
  /** What it is the date of, which gives it its shape. */
  name: DateName;
  daysLeft: number;
  urgent: boolean;
  /** How long is left, always with its verb. */
  count: string;
};
