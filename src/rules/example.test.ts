import { expect, test } from 'vitest';
import { exampleOpportunities } from './example';
import { inOrder } from './who-speaks-first';

const zones = ['Europe/Madrid', 'Pacific/Auckland', 'America/Los_Angeles'];
/** Every day of two years, one of them with a 29 February, at an awkward hour. */
const moments = Array.from({ length: 731 }, (_, day) => new Date(Date.UTC(2027, 0, 1 + day, 23, 30)));

test.each(zones)('in %s the example says the same on any day of the year', (timeZone) => {
  for (const now of moments) {
    const said = inOrder(exampleOpportunities(now, timeZone), now, timeZone).map(
      ({ opportunity: { id, status }, next: { name, daysLeft, urgent } }) => `${id}: ${status}, ${name} in ${daysLeft}${urgent ? ', urgent' : ''}`,
    );
    expect(said, now.toISOString()).toEqual([
      'hackathon: pending, closes in 4, urgent',
      'talk: pending, starts in 9',
      'grant: pending, closes in 13',
      'internship: pending, opens in 18',
      'job: pending, closes in 24',
      'conference: applied, starts in 30',
      'course: pending, closes in 34',
      'master: pending, closes in 66',
    ]);
  }
});

test('its dates are those of the day it is for whoever looks', () => {
  const now = new Date('2027-03-06T20:00:00Z');
  const closing = (timeZone: string) => exampleOpportunities(now, timeZone)[0]!.applicationWindow!.closes.date;
  expect(closing('Europe/Madrid')).toBe('2027-03-10');
  expect(closing('Pacific/Auckland')).toBe('2027-03-11');
});
