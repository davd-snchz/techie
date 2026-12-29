import type { Category } from './opportunity';

export const arms = ['study', 'work', 'compete', 'meet'] as const;
export type Arm = (typeof arms)[number];

const armOfCategory: Record<Category, Arm> = {
  scholarship: 'study',
  course: 'study',
  internship: 'work',
  job: 'work',
  hackathon: 'compete',
  other: 'compete',
  talk: 'meet',
  meetup: 'meet',
};

/** The Arm of the Galaxy that holds an Opportunity. Without a Category, that of "other". */
export const armOf = (category: Category | null): Arm => armOfCategory[category ?? 'other'];

/**
 * How far from the Black Hole a Star sits: 0 is now and 1 the edge of the Galaxy, which is as far as the days that
 * fit. It is nearly true to time, with a little more room for what is close.
 */
export const distance = (daysLeft: number, daysThatFit: number): number => (daysLeft / daysThatFit) ** 0.75;
