import { categories, descriptionLength, linkLength, modes, placeLength, titleLength, type Problem } from '@/rules/opportunity';
import type { Warning } from '@/rules/warnings';
import { opportunityMentioned, type ToolProblem } from './results';

/** What prevents saving, for whoever has to put it right without seeing any form. */
export function toolProblem({ field, code }: Problem): ToolProblem {
  return { code: code.replaceAll('-', '_'), field: fieldOf(field) + (partOfDate[code] ?? ''), what_to_do: whatToDo[code] };
}

/** What looks odd: a doubt, which prevents saving until it is allowed, or only something to tell the person. */
export function toolWarning(warning: Warning, publicUrl: string): ToolProblem {
  const { field, code } = warning;
  const said = { code: code.replaceAll('-', '_'), field: fieldOf(field), what_to_do: whatToSay[code] };
  return code === 'possible-duplicate' ? { ...said, opportunity: opportunityMentioned(warning.other, publicUrl) } : said;
}

export function tooManyCreated(perDay: number, from: Date, now: Date): ToolProblem {
  const minutes = Math.ceil((from.getTime() - now.getTime()) / 60_000);
  const wait = minutes < 120 ? `${minutes} minutes` : `${Math.ceil(minutes / 60)} hours`;
  return {
    code: 'too_many_created',
    what_to_do: `Nothing was saved: AIs can add ${perDay} Opportunities a day to an account. Try again in ${wait}, and tell the person.`,
  };
}

/** The same for the one of someone else as for one that does not exist. */
export const notFound: ToolProblem = {
  code: 'not_found',
  field: 'id',
  what_to_do: 'Use find_opportunities to get the id of one that exists.',
};

/** What an AI calls a field of the rules. */
export function fieldOf(field: Problem['field']): string {
  switch (field) {
    case 'dates':
      return 'application_window';
    case 'opens':
    case 'closes':
      return `application_window.${field}`;
    case 'starts':
    case 'ends':
      return `event.${field}`;
    default:
      return field;
  }
}

const partOfDate: Partial<Record<Problem['code'], string>> = {
  'not-a-date': '.date',
  'not-a-time': '.time',
  'not-a-time-zone': '.time_zone',
};

const whatToDo: Record<Problem['code'], string> = {
  'title-missing': 'Send the title as the source writes it.',
  'title-too-long': `Shorten it to ${titleLength} characters at most.`,
  'dates-missing': 'It needs "application_window", "event" or both. If the source gives no date, ask the person.',
  'not-a-date': 'Send a day that exists, as 2027-03-15. If the source does not make it clear, ask the person.',
  'not-a-time': 'Send it from 00:00 to 23:59, as 09:05. If the source gives none, leave it out.',
  'not-a-time-zone': 'Send a name such as Europe/Madrid, not an offset, or Etc/GMT+12 for Anywhere on Earth. Without it, it is the zone of the person.',
  'closing-missing': 'Send the day when applications close. If the source does not give it, ask the person.',
  'closes-before-opening': 'It is before "opens". Read both dates again, or ask the person.',
  'start-missing': 'Send the day when the event starts. If the source does not give it, ask the person.',
  'ends-before-starting': 'It is before "starts". Read both dates again, or ask the person.',
  'has-passed': 'It has passed, so it cannot be published in the Feed. Read its dates again, or ask the person.',
  'not-a-link': 'Send a whole address that begins with http:// or https://, or leave it out.',
  'link-too-long': `Send the shortest address that works, of ${linkLength} characters at most, or leave it out.`,
  'not-a-category': `Send one of: ${categories.join(', ')}. If none fits, leave it out.`,
  'not-a-mode': `Send one of: ${modes.join(', ')}. If the source does not say it, leave it out.`,
  'place-too-long': `Shorten it to ${placeLength} characters at most.`,
  'description-too-long': `Shorten it to ${descriptionLength} characters at most.`,
};

const whatToSay: Record<Warning['code'], string> = {
  'date-passed':
    'Nothing was saved: this date has already passed. Read its year again and tell the person. If they want it as it is, repeat with "allow_passed": true.',
  'possible-duplicate':
    'Nothing was saved: the person already has "opportunity", which has the same link, or the same title and a date. Tell them. If they want both, repeat with "allow_duplicate": true.',
  'closes-after-start': 'Saved, but applications close after the event starts. Check both dates in the source, and tell the person.',
  'far-away': 'Saved, but it is more than a year and a half away. Check the year in the source, and tell the person.',
};

/** Whether the AI already knows of it: a field with another shape was read as if it were not there. */
export function alreadySaid({ code, field = '' }: ToolProblem, misshapen: ToolProblem[]): boolean {
  const fields = misshapen.map((said) => said.field ?? '');
  if (code === 'dates_missing') return fields.some((said) => said === 'application_window' || said === 'event');
  return fields.some((said) => said === field || field.startsWith(`${said}.`));
}
