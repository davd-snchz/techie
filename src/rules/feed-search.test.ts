import { describe, expect, test } from 'vitest';
import { addressOfFeed, cleared, looksForSomething, readFeedSearch, wordsIn } from './feed-search';

const nothing = { order: 'newest', text: '', category: null, mode: null } as const;

describe('reading what an address asks of the Feed', () => {
  test('it gives the order, the text, the Category and the mode', () => {
    expect(readFeedSearch({ order: 'most-voted', text: '  Beca   en Málaga ', category: 'scholarship', mode: 'online' })).toEqual({
      order: 'most-voted',
      text: 'Beca en Málaga',
      category: 'scholarship',
      mode: 'online',
    });
  });

  test.each([
    [{}],
    [{ order: '', text: '', category: '', mode: '' }],
    [{ order: ['most-voted'], text: ['a', 'b'], category: ['job'], mode: {} }],
    // An Opportunity can be both, but nobody looks for it: each of the other two brings it.
    [{ order: 'oldest', text: 7, category: 'party', mode: 'both' }],
    [{ text: ' 🚀 ++ ', category: null, mode: undefined }],
  ])('what cannot be looked for is as if it was not there: %j', (given) => {
    expect(readFeedSearch(given)).toEqual(nothing);
  });

  test('a text has a maximum', () => {
    expect(readFeedSearch({ text: 'a'.repeat(5000) }).text).toHaveLength(100);
  });
});

test('the address of a search only says what is looked for, and is read back the same', () => {
  expect(addressOfFeed(nothing)).toBe('/feed');
  expect(addressOfFeed({ ...nothing, category: 'job' })).toBe('/feed?category=job');
  expect(addressOfFeed({ ...nothing, order: 'most-voted' })).toBe('/feed?order=most-voted');
  expect(addressOfFeed({ ...nothing, category: 'job' }, '/feed/add/1')).toBe('/feed/add/1?category=job');
  const search = { order: 'most-voted', text: 'I+D & más', category: 'talk', mode: 'in-person' } as const;
  const address = addressOfFeed(search);
  expect(address).toBe('/feed?order=most-voted&text=I%2BD+%26+m%C3%A1s&category=talk&mode=in-person');
  expect(readFeedSearch(Object.fromEntries(new URL(address, 'https://example.com').searchParams))).toEqual(search);
});

test('an order alone looks for nothing, and clearing a search keeps the order', () => {
  expect(looksForSomething({ ...nothing, order: 'most-voted' })).toBe(false);
  expect(looksForSomething({ ...nothing, mode: 'online' })).toBe(true);
  expect(cleared({ order: 'most-voted', text: 'beca', category: 'job', mode: 'online' })).toEqual({ ...nothing, order: 'most-voted' });
});

describe('the words of a search', () => {
  test('they have no accents, capitals or signs', () => {
    expect(wordsIn('Investigación (NODE.js) e-mail')).toEqual(['investigacion', 'node', 'js', 'e', 'mail']);
    expect(wordsIn(' & | ! :* ')).toEqual([]);
  });

  test('one that begins another says nothing more, and there are eight at most', () => {
    expect(wordsIn('hack hackathon hack HACKATHON')).toEqual(['hackathon']);
    // A letter alone is a whole word, as in the language R.
    expect(wordsIn('r radio')).toEqual(['r', 'radio']);
    expect(wordsIn('q w e r t y u i o p')).toEqual(['q', 'w', 'e', 'r', 't', 'y', 'u', 'i']);
  });
});
