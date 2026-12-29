import { categories, descriptionLength, modes, titleLength, type Problem } from '@/rules/opportunity';
import type { ToolProblem } from './results';

/** What prevents saving, for whoever has to put it right without seeing any form. */
export function toolProblem({ field, code }: Problem): ToolProblem {
  return { code: code.replaceAll('-', '_'), field: fieldOf(field) + (partOfDate[code] ?? ''), what_to_do: whatToDo[code] };
}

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
  'dates-missing': 'Send "application_window", "event" or both. If the source gives no date, ask the person.',
  'not-a-date': 'Send a day that exists, as 2027-03-15. If the source does not make it clear, ask the person.',
  'not-a-time': 'Send it from 00:00 to 23:59, as 09:05. If the source gives none, leave it out.',
  'not-a-time-zone': 'Send a name such as Europe/Madrid, not an offset, or Etc/GMT+12 for Anywhere on Earth. Without it, it is the zone of the person.',
  'closing-missing': 'Send the day when applications close. If the source does not give it, ask the person.',
  'closes-before-opening': 'It is before "opens". Read both dates again, or ask the person.',
  'start-missing': 'Send the day when the event starts. If the source does not give it, ask the person.',
  'ends-before-starting': 'It is before "starts". Read both dates again, or ask the person.',
  'not-a-link': 'Send a whole address that begins with http:// or https://, or leave it out.',
  'not-a-category': `Send one of: ${categories.join(', ')}. If none fits, leave it out.`,
  'not-a-mode': `Send one of: ${modes.join(', ')}. If the source does not say it, leave it out.`,
  'description-too-long': `Shorten it to ${descriptionLength} characters at most.`,
};

/** Whether the AI already knows of it: a field with another shape was read as if it were not there. */
export function alreadySaid({ code, field = '' }: ToolProblem, misshapen: ToolProblem[]): boolean {
  const fields = misshapen.map((said) => said.field ?? '');
  if (code === 'dates_missing') return fields.some((said) => said === 'application_window' || said === 'event');
  return fields.some((said) => said === field || field.startsWith(`${said}.`));
}
