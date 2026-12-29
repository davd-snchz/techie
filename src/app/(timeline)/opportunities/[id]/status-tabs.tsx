'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { statuses } from '@/rules/opportunity';
import type { Opportunity } from '@/operations/opportunities';
import { Choice } from '../../../ui/choice';
import { saveStatus, StatusNotice } from '../status-notice';
import { statusForm } from './status-form';

export function StatusTabs({ opportunity: { id, status }, eventAhead }: { opportunity: Opportunity; eventAhead: boolean }) {
  const t = useTranslations('Status');
  const [answer, action] = useActionState(saveStatus, null);
  const said = status === 'applied' && eventAhead ? 'appliedWithEvent' : status;

  return (
    <>
      <StatusNotice answer={answer} words={t(`changed.${said}`)} action={action} />
      <Choice
        id={statusForm}
        label={t('label')}
        name="status"
        options={statuses.map((value) => ({ value, words: t(value) }))}
        current={status}
        action={action}
      >
        <input type="hidden" name="id" value={id} />
      </Choice>
    </>
  );
}
