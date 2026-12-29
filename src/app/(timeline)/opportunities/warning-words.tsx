import { useTranslations } from 'next-intl';
import type { DateName } from '@/rules/next-date';
import type { OpportunityDraft } from '@/rules/opportunity';
import type { Warning } from '@/rules/warnings';
import type { FieldWarning } from '../../ui/field';
import { Icon } from '../../ui/icons';

/** Says a warning about what is in the form, with what can be done about it. `move` changes the day of some dates. */
export function useWarningWords(
  { applicationWindow, event }: OpportunityDraft,
  move: (days: Partial<Record<DateName, string>>, about: DateName) => void,
) {
  const t = useTranslations('OpportunityForm.warnings');
  const written = { ...applicationWindow, ...event };

  return (warning: Warning): FieldWarning => {
    switch (warning.code) {
      case 'date-passed': {
        const { field, moved } = warning;
        const [from, to] = [yearOf(written[field]?.date), yearOf(moved[field])];
        const both = Object.keys(moved).length > 1;
        return {
          words: t('date-passed'),
          help: (
            <button type="button" onClick={() => move(moved, field)}>
              {both ? t('moveBoth', { years: to - from }) : t('moveIt', { year: String(to) })}
            </button>
          ),
        };
      }
      case 'closes-after-start':
        return { words: t('closes-after-start') };
      case 'far-away':
        return { words: t('far-away', { year: String(yearOf(written[warning.field]?.date)) }) };
      case 'possible-duplicate': {
        const { id, title, status } = warning.other;
        return {
          words: t(`same-${warning.field}`, { title, status }),
          // In another tab, because leaving the form would lose what is written in it.
          help: (
            <a href={`/opportunities/${id}`} target="_blank" aria-label={t('seeApart')}>
              {t('see')}
              <Icon name="open" />
            </a>
          ),
        };
      }
    }
  };
}

const yearOf = (day: string | undefined) => Number(day?.slice(0, 4));
