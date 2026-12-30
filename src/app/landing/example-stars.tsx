'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { firstOptions } from '@/rules/galaxy-options';
import { GalaxyView } from '../galaxy/galaxy-view';
import { starOf } from '../galaxy/star-of';
import { useExample } from './use-example';

/** Nothing has passed in the example. */
const passed: string[] = [];

/** The Galaxy of the example. What is chosen in it, also that it does not turn, is forgotten with the page. */
export function ExampleStars({ now }: { now: string }) {
  const words = useTranslations('Opportunity');
  const language = useLocale();
  const example = useExample(now);
  const stars = useMemo(() => example.ahead.map((ahead) => starOf(ahead, { now: example.now, timeZone: example.timeZone, words, language })), [example, words, language]);
  const [chosen, choose] = useState<string | null>(null);
  const [turn, setTurn] = useState(firstOptions.turn);
  return (
    <GalaxyView
      inPage
      stars={stars}
      passed={passed}
      chosen={chosen}
      choose={choose}
      options={{ ...firstOptions, turn }}
      turnOrStop={() => setTurn(turn === 'on' ? 'off' : 'on')}
    />
  );
}
