import { dayLater } from '@/rules/calendar';
import { calendarDay } from '@/rules/day';
import { mostStars } from '@/rules/galaxy';
import { categories, type OpportunityDates } from '@/rules/opportunity';
import type { Shown } from '../(timeline)/opportunity-words';

const names = ['Aurora grant', 'City hackathon', 'Summer internship in a laboratory', 'Night of science', 'Course of old maps', 'Junior engineer'];

/** As many invented Opportunities as the Galaxy draws, always the same: a crowded week, and fewer and fewer up to a year. */
export function manyOpportunities(now: Date, timeZone: string): (Shown & OpportunityDates)[] {
  const today = calendarDay(now, timeZone);
  const on = (days: number) => ({ date: dayLater(today, days) });
  return Array.from({ length: mostStars }, (_, index) => {
    const days = 1 + Math.floor(364 * (index / mostStars) ** 2);
    const hasEvent = index % 3 !== 0;
    return {
      id: `invented-${index}`,
      title: `${names[index % names.length]} ${index + 1}`,
      status: index % 5 === 4 ? 'applied' : 'pending',
      link: null,
      category: categories[index % categories.length]!,
      mode: 'in-person',
      place: null,
      invented: true,
      applicationWindow: { opens: index % 4 === 0 ? on(days - 1) : null, closes: on(days) },
      event: hasEvent ? { starts: on(days + 20), ends: index % 2 ? on(days + 22) : null } : null,
    };
  });
}
