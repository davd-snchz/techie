import { expect, test } from 'vitest';
import type { OpportunityDraft } from './opportunity';
import { possibleDuplicate, type Comparable } from './possible-duplicate';

const madrid = 'Europe/Madrid';
const aurora: Comparable = {
  textFromFeed: false,
  id: 'aurora',
  title: 'Beca Aurora',
  status: 'pending',
  link: 'https://example.com/aurora?year=2027',
  applicationWindow: { opens: { date: '2027-03-10' }, closes: { date: '2027-03-20' } },
  event: { starts: { date: '2027-04-01' }, ends: { date: '2027-04-03' } },
};
const nothing: OpportunityDraft = { title: '', applicationWindow: null, event: null };

/** The id of the other one and what they share, or nothing. */
function say(draft: Partial<OpportunityDraft>, others: Comparable[] = [aurora]) {
  const found = possibleDuplicate({ ...nothing, ...draft }, others, madrid);
  return found && `${found.other.id}, by ${found.same}`;
}

const closing = (date: string) => ({ opens: null, closes: { date } });

test('the same link, whatever the title and the dates', () => {
  expect(say({ link: ' https://example.com/aurora?year=2027 ', title: 'Another' })).toBe('aurora, by link');
  expect(say({ link: 'https://example.com/aurora?year=2028' })).toBeNull();
  expect(say({ link: 'https://example.com/boreal' })).toBeNull();
});

test.each(['http://example.com/aurora?year=2027', 'https://www.example.com/aurora?year=2027', 'HTTPS://Example.COM:443/aurora/?year=2027'])(
  'a link is the same if it can only lead to the same page: %s',
  (link) => {
    expect(say({ link })).toBe('aurora, by link');
  },
);

test('the same title and one date in common, which can be any of the four', () => {
  const title = ' beca  AURORA';
  expect(say({ title, applicationWindow: closing('2027-03-20') })).toBe('aurora, by title');
  expect(say({ title, applicationWindow: { opens: { date: '2027-03-10' }, closes: null } })).toBe('aurora, by title');
  expect(say({ title, applicationWindow: closing('2027-03-21'), event: { starts: { date: '2027-04-01' }, ends: null } })).toBe('aurora, by title');
  expect(say({ title, event: { starts: { date: '2027-04-02' }, ends: { date: '2027-04-03' } } })).toBe('aurora, by title');
});

test('the title alone, or the dates alone, are not enough', () => {
  expect(say({ title: 'Beca Aurora' })).toBeNull();
  expect(say({ title: 'Beca Aurora', applicationWindow: closing('2028-03-20') })).toBeNull();
  expect(say({ title: 'Beca Aurora', event: { starts: { date: '2027-03-20' }, ends: null } })).toBeNull();
  expect(say({ title: 'Beca Boreal', applicationWindow: closing('2027-03-20') })).toBeNull();
});

test('nothing written repeats nothing', () => {
  const bare: Comparable = { ...aurora, link: null };
  expect(say({}, [bare])).toBeNull();
  expect(say({ link: 'not a link' }, [bare])).toBeNull();
});

test('a discarded one counts too, and says so', () => {
  const found = possibleDuplicate({ ...nothing, link: aurora.link }, [{ ...aurora, status: 'discarded' }], madrid);
  expect(found).toMatchObject({ same: 'link', other: { id: 'aurora', title: 'Beca Aurora', status: 'discarded' } });
});

test('the one with the same link goes before the one with the same title', () => {
  const byTitle: Comparable = { ...aurora, id: 'by-title', link: null };
  expect(say({ title: 'Beca Aurora', link: aurora.link, applicationWindow: aurora.applicationWindow }, [byTitle, aurora])).toBe('aurora, by link');
});

test('a date with the time of another zone is in common by its day there or by the one of the person', () => {
  const title = 'Beca Aurora';
  // 20 March, anywhere on Earth, is over on 21 March in Madrid.
  const anywhere = { date: '2027-03-20', time: '23:59', timeZone: 'Etc/GMT+12' };
  expect(say({ title, applicationWindow: { opens: null, closes: anywhere } })).toBe('aurora, by title');
  const timed: Comparable = { ...aurora, event: null, applicationWindow: { opens: null, closes: anywhere } };
  expect(say({ title, applicationWindow: closing('2027-03-21') }, [timed])).toBe('aurora, by title');
  expect(say({ title, applicationWindow: closing('2027-03-22') }, [timed])).toBeNull();
});
