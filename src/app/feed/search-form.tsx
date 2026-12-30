'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { addressOfFeed, readFeedSearch, searchLength, searchModes, type FeedSearch } from '@/rules/feed-search';
import { categories } from '@/rules/opportunity';
import { Button } from '../ui/button';
import { ButtonLink } from '../ui/button-link';
import { Field } from '../ui/field';
import { Icon } from '../ui/icons';
import { Select } from '../ui/select';
import unseen from '../ui/unseen.module.css';
import styles from './search-form.module.css';

type Props = {
  /** What the address says. */
  search: FeedSearch;
  nothingMatches: boolean;
};

/** Leads to the address of what is looked for. Without JavaScript the browser goes there by itself. */
export function SearchForm({ search, nothingMatches }: Props) {
  const t = useTranslations('Feed');
  const words = useTranslations('Opportunity');
  const router = useRouter();
  const [isSearching, startSearching] = useTransition();
  const [hasSearched, setHasSearched] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const address = addressOfFeed(search);
  /** Where the fields already say what the address does, so that nothing is taken from whoever is still writing. */
  const askedFor = useRef(address);

  // The address also changes from outside, as on going Back.
  useEffect(() => {
    if (askedFor.current === address) return;
    askedFor.current = address;
    for (const [part, value] of Object.entries(search)) {
      const field = form.current?.elements.namedItem(part);
      if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = value ?? '';
    }
  }, [address, search]);

  function look() {
    const next = addressOfFeed(readFeedSearch(Object.fromEntries(new FormData(form.current!))));
    askedFor.current = next;
    setHasSearched(true);
    startSearching(() => router.push(next, { scroll: false }));
  }

  return (
    <search>
      <form
        ref={form}
        action="/feed"
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          look();
        }}
      >
        <Field
          label={t('search')}
          type="search"
          name="text"
          placeholder={t('searchIn')}
          maxLength={searchLength}
          defaultValue={search.text}
          enterKeyHint="search"
          autoComplete="off"
        />
        <Select label={words('category')} name="category" defaultValue={search.category ?? ''} onChange={look}>
          <option value="">{t('any')}</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {words(`categories.${category}`)}
            </option>
          ))}
        </Select>
        <Select label={words('mode')} name="mode" defaultValue={search.mode ?? ''} onChange={look}>
          <option value="">{t('any')}</option>
          {searchModes.map((mode) => (
            <option key={mode} value={mode}>
              {words(`modes.${mode}`)}
            </option>
          ))}
        </Select>
        <Button>
          <Icon name="search" />
          {t('search')}
        </Button>
        {search.order !== 'newest' && <input type="hidden" name="order" value={search.order} />}
      </form>
      <p role="status" className={unseen.unseen}>
        {hasSearched && !isSearching && (nothingMatches ? t('nothingMatches') : t('searched'))}
      </p>
    </search>
  );
}

/** The way back to the whole Feed, in the same order. The button goes away with what it clears, so the focus goes to the top. */
export function ClearSearch({ to }: { to: string }) {
  const t = useTranslations('Feed');
  return (
    <ButtonLink href={to} onNavigate={() => document.querySelector<HTMLElement>('main h1')?.focus()}>
      {t('clear')}
    </ButtonLink>
  );
}
