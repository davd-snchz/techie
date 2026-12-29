import { useTranslations } from 'next-intl';
import { Shell } from '../shell';

/** There is nothing to ask: it took too long, or what the AI sent cannot be used. */
export function NotAsked({ why }: { why: 'over' | 'failed' }) {
  const t = useTranslations('Connect');
  return (
    <Shell slim>
      <h1>{t(why)}</h1>
      <p>{t(`${why}Then`)}</p>
    </Shell>
  );
}
