import { useTranslations } from 'next-intl';
import type { Copy } from '@/operations/add-post';
import { ButtonLink } from '../../ui/button-link';
import { Icon } from '../../ui/icons';

type Props = {
  /** What the person has of the Post, if anything. */
  copy: Copy | undefined;
  /** Where its preview is. */
  preview: string;
  main?: boolean;
  /** The id of its title, where there are several. */
  describedBy?: string;
};

/** Adds a Post, or opens the copy that the person already has. */
export function AddButton({ copy, preview, main = false, describedBy }: Props) {
  const t = useTranslations('AddPost');
  return copy ? (
    <ButtonLink quiet href={`/opportunities/${copy.id}`} prefetch={false} aria-describedby={describedBy} data-already>
      <Icon name="applied" />
      {t('already')}
    </ButtonLink>
  ) : (
    <ButtonLink main={main} href={preview} scroll={false} prefetch={false} aria-describedby={describedBy}>
      <Icon name="add" />
      {t('add')}
    </ButtonLink>
  );
}
