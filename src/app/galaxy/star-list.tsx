import { useTranslations } from 'next-intl';
import { memo, useImperativeHandle, useRef, useState, type Ref } from 'react';
import unseen from '../ui/unseen.module.css';
import { datesIn, type Focused, type Star } from './star';

/** The keys of the Black Hole among those of the Stars, which are the `id` of their Opportunities. */
const hole = 'hole';

export type StarListHandle = {
  /** Where the Tab key stops, or nothing if there is no list. */
  stop: () => HTMLElement | null;
  /** The button of the Black Hole. */
  hole: () => HTMLElement | null;
};

type Props = {
  ref: Ref<StarListHandle>;
  /** In the order of who speaks first. */
  stars: Star[];
  selectedId: string | null;
  /** What the Black Hole says. */
  passed: string;
  /** What has the keyboard, or nothing once it leaves. */
  focus: (on: Focused | null) => void;
  press: (id: string) => void;
  /** Without it the Black Hole is only said, because there is nothing to open. */
  openHole?: () => void;
};

/**
 * The Galaxy for whoever does not see it, and what the keyboard goes through: a button for each Star, in the order of
 * who speaks first, and the Black Hole. All of them are one stop of the Tab key. Nobody sees them: what has the focus
 * is seen in the drawing. They know nothing of the turn or the zoom, so they cost nothing while it moves.
 */
export const StarList = memo(function StarList({ ref, stars, selectedId, passed, focus, press, openHole }: Props) {
  const t = useTranslations('Galaxy');
  const list = useRef<HTMLOListElement>(null);
  const keys = [...stars.map(({ id }) => id), ...(openHole ? [hole] : [])];
  const { stop, setStop } = useStop(keys, selectedId);

  const buttonOf = (key: string) => list.current?.querySelectorAll('button')[keys.indexOf(key)] ?? null;
  useImperativeHandle(ref, () => ({ stop: () => buttonOf(stop), hole: () => buttonOf(hole) }));

  const walk = (event: React.KeyboardEvent) => {
    const at = keys.indexOf(stop);
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: keys.length - 1 }[event.key];
    if (to === undefined || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (keys[to]) buttonOf(keys[to])?.focus();
  };

  const onFocus = (key: string) => ({
    tabIndex: key === stop ? 0 : -1,
    onFocus: ({ currentTarget }: React.FocusEvent) => {
      setStop(key);
      // Whoever came with a mouse sees no ring, as in any other button.
      if (currentTarget.matches(':focus-visible')) focus(key === hole ? hole : { id: key });
    },
    onBlur: ({ currentTarget }: React.FocusEvent) => {
      // In another window, it still has it.
      if (document.activeElement !== currentTarget) focus(null);
    },
  });

  return (
    <ol ref={list} className={unseen.unseen} aria-label={t('stars')} onKeyDown={walk}>
      {stars.map((star) => (
        <li key={star.id}>
          <button type="button" aria-pressed={star.id === selectedId} onClick={() => press(star.id)} {...onFocus(star.id)}>
            <Words of={star} />
          </button>
        </li>
      ))}
      <li>
        {openHole ? (
          <button type="button" onClick={openHole} {...onFocus(hole)}>
            {t('hole')}. {passed}
          </button>
        ) : (
          `${t('hole')}. ${passed}`
        )}
      </li>
    </ol>
  );
});

/** Its name and every date, each with how long is left. */
function Words({ of: star }: { of: Star }) {
  const t = useTranslations('Status');
  const dates = datesIn(star).map(({ count, exact }) => `${count}, ${exact}`);
  return [star.title, ...(star.status === 'applied' ? [t('applied')] : []), ...dates].join('. ');
}

/**
 * Where the Tab key stops: the last one that had the focus or was selected and, if none, the first. When it is no
 * longer there, the one that takes its place.
 */
function useStop(keys: string[], selectedId: string | null) {
  const [last, setLast] = useState<{ key: string; at: number } | null>(null);
  const [lastSelected, setLastSelected] = useState<string | null>(null);
  const setStop = (key: string) => setLast({ key, at: keys.indexOf(key) });

  const at = last ? keys.indexOf(last.key) : 0;
  if (selectedId !== lastSelected) {
    setLastSelected(selectedId);
    if (selectedId) setStop(selectedId);
  } else if (last && at < 0) {
    // After the last Star comes the Black Hole, which is not in the place of any.
    const place = Math.min(last.at, Math.max(0, keys.length - 2));
    setLast({ key: keys[place]!, at: place });
  } else if (last && at !== last.at) setLast({ ...last, at });
  return { stop: last && at >= 0 ? last.key : keys[0]!, setStop };
}
