import { expect, test } from 'vitest';
import { readRemoval, readReport } from './report';

test('a Report has one of the four reasons, and words only if the person writes them', () => {
  for (const reason of ['spam', 'misleading', 'offensive', 'other']) {
    expect(readReport({ reason, words: '' })).toEqual({ is: 'read', reason, words: null });
  }
  expect(readReport({ reason: 'spam', words: '  It is\r\n\r\nan advert ' })).toEqual({ is: 'read', reason: 'spam', words: 'It is\n\nan advert' });
  // What nobody can see is nothing, and Postgres does not take the first of these.
  expect(readReport({ reason: 'spam', words: '\0 \u200b' })).toEqual({ is: 'read', reason: 'spam', words: null });
  for (const reason of [undefined, null, '', 'urgent', ['spam'], 'toString']) {
    expect(readReport({ reason, words: 'Something' })).toEqual({ is: 'wrong', problem: 'reason-missing' });
  }
  expect(readReport({ reason: 'spam', words: 7 })).toEqual({ is: 'read', reason: 'spam', words: null });
});

test('the words of a Report have up to 500 characters', () => {
  expect(readReport({ reason: 'other', words: '😀'.repeat(500) })).toMatchObject({ is: 'read' });
  expect(readReport({ reason: 'other', words: '😀'.repeat(501) })).toEqual({ is: 'wrong', problem: 'words-too-long' });
});

test('"other" is not a reason to delete a Post unless it says which one', () => {
  expect(readRemoval({ reason: 'spam', words: '' })).toEqual({ is: 'read', reason: 'spam', words: null });
  expect(readRemoval({ reason: 'other', words: '  ' })).toEqual({ is: 'wrong', problem: 'words-missing' });
  expect(readRemoval({ reason: 'other', words: 'It is not an Opportunity' })).toEqual({ is: 'read', reason: 'other', words: 'It is not an Opportunity' });
});
