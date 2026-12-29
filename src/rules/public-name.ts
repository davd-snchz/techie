export const publicNameLength = { min: 3, max: 30 };

/** Marks, controls and blanks that nobody can see, and that would make two names look the same. */
const unseen = /[\p{C}\p{Default_Ignorable_Code_Point}]/gu;

/** A Public Name as it is kept and shown, or nothing if it does not have from 3 to 30 characters. */
export function publicName(written: string): string | null {
  const name = written.normalize('NFC').replace(/\s+/gu, ' ').replace(unseen, '').trim();
  const { length } = Array.from(name);
  return length >= publicNameLength.min && length <= publicNameLength.max ? name : null;
}
