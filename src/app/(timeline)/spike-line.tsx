import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { memo, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { isTip } from '@/rules/bend';
import { dayInWords, shortDay, weekdayAndDay } from '@/rules/day';
import { datesWritten, furtherOn, nowAt, slant, speaking, spikeAt, type Ruler, type Spike } from '@/rules/spikes';
import { Button } from '../ui/button';
import { keyLeadsTo } from '../ui/one-stop';
import { star, stars } from '../ui/shapes';
import { exactDate, TimeLeftInWords } from '../ui/time-left';
import unseen from '../ui/unseen.module.css';
import { Applied, type Shown } from './opportunity-words';
import styles from './spike-line.module.css';
import { SpikeShape } from './spike-shape';
import { useBend } from './use-bend';
import { usePointing } from './use-pointing';

/** What the one that speaks needs beyond the end of its spike. */
const aroundTheTip = 30;
/** Where the dates are written. No spike enters it: the ones that go down leave the line from under it. */
const strip = 50;
const base = { up: speaking.length + aroundTheTip, down: speaking.length + aroundTheTip + strip };
const height = base.down + speaking.length + aroundTheTip;
/** After the last spike there is room for the blade of one that has not opened. */
const afterTheLast = 170;

type Props = {
  /** What scrolls. */
  scroller: React.RefObject<HTMLDivElement | null>;
  spikes: Spike<Shown>[];
  /** The ones that the options leave out too: the line goes as far as them, so that it does not move when they change. */
  everyone: Spike<Shown>[];
  spoken: Spike<Shown> | undefined;
  selected: Spike<Shown> | undefined;
  today: string;
  ruler: Ruler;
  /** What it is given is the `id` of an Opportunity. */
  select: (id: string) => void;
  /** Leads to its details, if it has them. */
  open: (opportunity: Shown) => void;
};

/** The line, which moves through time, with every spike on it. The keyboard has all of them in one stop. */
export function SpikeLine({ scroller, spikes, everyone, spoken, selected, today, ruler, select, open }: Props) {
  const t = useTranslations('Timeline');
  const buttons = useRef<HTMLOListElement>(null);
  const [stop, setStop] = useState<string | null>(null);
  const { drag, dragging } = useDrag(scroller, useBend(scroller, spikes, spoken));

  const has = (id: string | null) => spikes.some(({ opportunity }) => opportunity.id === id);
  const stopAt = has(stop) ? stop : (selected ?? spikes[0])?.opportunity.id;

  /** The spike that is pointed at, and whether it is by its tip. */
  const under = ({ clientX, clientY, currentTarget }: React.MouseEvent) => {
    const { left, top } = currentTarget.getBoundingClientRect();
    const y = clientY - top;
    if (y > base.up && y < base.down) return null;
    const side = y <= base.up ? 'up' : 'down';
    const away = Math.abs(y - base[side]);
    const spike = spikeAt({ side, x: clientX - left, away }, spikes, spoken);
    return spike ? { spike, id: spike.opportunity.id, byTip: isTip(spike === spoken ? speaking : spike, away) } : null;
  };

  const buttonOf = (id: string) => buttons.current?.querySelector<HTMLElement>(`[data-id="${id}"]`);
  const choose = (id: string) => {
    setStop(id);
    select(id);
    // The focus, if it is on another spike, goes along: Enter opens the one selected.
    const focused = document.activeElement;
    if (buttons.current?.contains(focused) && focused !== buttonOf(id)) buttonOf(id)?.focus({ preventScroll: true, focusVisible: false });
  };
  const pointing = usePointing(choose, selected !== undefined);
  /** Whether what was last pressed was with a finger, which cannot look before pressing. */
  const byFinger = useRef(false);

  const press = (id: string) => {
    choose(id);
    const spike = spikes.find(({ opportunity }) => opportunity.id === id);
    if (spike) open(spike.opportunity);
  };

  // The keyboard goes back to the spike that it opened, once its layer closes.
  const opener = useRef<HTMLElement | null>(null);
  const isInSight = usePathname() === '/';
  useEffect(() => {
    if (!isInSight) return;
    opener.current?.focus({ preventScroll: true });
    opener.current = null;
  }, [isInSight]);

  const walk = (event: React.KeyboardEvent) => {
    const at = spikes.findIndex(({ opportunity }) => opportunity.id === stopAt);
    const to = keyLeadsTo(event, at, spikes.length);
    if (to !== undefined) buttons.current?.querySelectorAll('button')[to]?.focus();
  };

  return (
    <>
      <div ref={scroller} className={styles.window}>
        <div
          className={`${styles.world} ${dragging ? styles.dragging : ''}`}
          style={{ width: Math.max(0, ...everyone.map(({ x }) => x)) + afterTheLast, height, cursor: dragging ? undefined : 'grab' }}
          onPointerDown={(event) => {
            const pointed = under(event);
            const tip = pointed?.byTip && event.pointerType === 'mouse' && event.button === 0 ? pointed : null;
            byFinger.current = event.pointerType !== 'mouse';
            pointing.forget();
            if (tip) choose(tip.id);
            drag.start(event, tip?.spike);
          }}
          onPointerMove={(event) => {
            if (!drag.move(event) && event.pointerType === 'mouse') pointing.at(under(event)?.id);
          }}
          onPointerUp={drag.end}
          onPointerCancel={drag.end}
          onPointerLeave={pointing.forget}
          // What was pointed at goes away with the line.
          onWheel={pointing.forget}
          onClick={(event) => {
            // A keyboard or a screen reader presses the button itself; a pointer, whatever is nearest.
            const button = (event.target as Element).closest<HTMLElement>('[data-id]');
            if (button) {
              opener.current = button;
              return press(button.dataset.id!);
            }
            const id = drag.moved() ? undefined : under(event)?.id;
            if (!id) return;
            if (byFinger.current && id !== selected?.opportunity.id) choose(id);
            else press(id);
          }}
        >
          <Scale everyone={everyone} today={today} ruler={ruler} />
          <div className={styles.spikes} data-selected={selected !== undefined} aria-hidden="true">
            {spikes.map((spike) => (
              <SpikeShape key={spike.opportunity.id} spike={spike} speaks={spike === spoken} base={base[spike.side]} />
            ))}
          </div>
          <div className={styles.blade} style={{ '--now': `${nowAt}px`, top: base.up } as React.CSSProperties} />
          <div className={styles.edge} style={{ top: base.down }} />
          <svg className={styles.drawing} aria-hidden="true">
            <path className={styles.now} d={star(nowAt, base.up, 40, stars.now)} />
          </svg>
          <Today day={today} />
          <ol ref={buttons} aria-label={t('spikes')} onKeyDown={walk}>
            {spikes.map((spike) => {
              const { id } = spike.opportunity;
              return (
                <SpikeButton
                  key={id}
                  spike={spike}
                  length={spike === spoken ? speaking.length : spike.length}
                  isSelected={spike === selected}
                  isStop={id === stopAt}
                  focus={() => choose(id)}
                />
              );
            })}
          </ol>
        </div>
      </div>
      <Ends scroller={scroller} spikes={spikes} />
    </>
  );
}

/** What is under the line, which does not change while the person points: its dates, and a tick for each day. */
const Scale = memo(function Scale({ everyone, today, ruler }: Pick<Props, 'everyone' | 'today' | 'ruler'>) {
  const language = useLocale();
  const { perDay, datesEvery } = ruler;
  const inWords = datesEvery === 1 ? weekdayAndDay : shortDay;
  const ticks = useId();
  return (
    <div aria-hidden="true">
      <svg className={styles.drawing}>
        <pattern id={ticks} x={nowAt + perDay / 2} y={base.up} width={7 * perDay} height={strip} patternUnits="userSpaceOnUse">
          {Array.from({ length: 7 }, (_, day) => {
            const x = (day + 0.5) * perDay;
            const [half, long] = day === 6 || datesEvery === 1 ? [2, 21] : [0.8, 14];
            return <path key={day} className={styles.tick} d={`M${x - half} 0L${x} ${long}L${x + half} 0Z`} />;
          })}
        </pattern>
        <rect x={nowAt + perDay / 2} y={base.up} width="100%" height={strip} fill={`url(#${ticks})`} />
      </svg>
      {datesWritten(everyone, today, ruler).map(({ day, x }) => (
        <span key={day} className={styles.date} style={{ left: x, top: base.up + 23 }}>
          {inWords(day, language)}
          {day.slice(0, 4) !== today.slice(0, 4) && ` ${day.slice(0, 4)}`}
        </span>
      ))}
    </div>
  );
});

function Today({ day }: { day: string }) {
  const t = useTranslations('Timeline');
  const language = useLocale();
  return (
    <p className={styles.today} style={{ top: base.up + 20 }}>
      <strong>{t('today')}</strong> <span>{dayInWords(day, language)}</span>
    </p>
  );
}

type SpikeButtonProps = {
  spike: Spike<Shown>;
  length: number;
  isSelected: boolean;
  /** Whether the Tab key stops at this one. */
  isStop: boolean;
  focus: () => void;
};

/** What a spike says to whoever does not see it, and what gets the focus. The pointer goes by the drawing. */
function SpikeButton({ spike: { opportunity, branch, side, x }, length, isSelected, isStop, focus }: SpikeButtonProps) {
  const language = useLocale();
  const beside = 12;
  return (
    <li>
      <button
        type="button"
        data-id={opportunity.id}
        className={styles.spike}
        style={{ left: x - beside, top: side === 'up' ? base.up - length : base.down, width: 2 * beside + length * slant, height: length }}
        aria-pressed={isSelected}
        tabIndex={isStop ? 0 : -1}
        onFocus={focus}
      >
        <span className={unseen.unseen}>
          {opportunity.title}. <Applied status={opportunity.status} />
          <TimeLeftInWords date={branch.date} />, {exactDate(branch.date, language)}
        </span>
      </button>
    </li>
  );
}

/** Under the line: how many are further on, which leads to them, and the way back to today. */
function Ends({ scroller, spikes }: { scroller: React.RefObject<HTMLDivElement | null>; spikes: Spike<Shown>[] }) {
  const t = useTranslations('Timeline');
  const [{ howMany, nearest, away }, setSeen] = useState<{ howMany: number; nearest: number | null; away: boolean }>({ howMany: 0, nearest: null, away: false });
  const further = useRef<HTMLDivElement>(null);
  const today = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scroller.current!;
    const look = () => {
      const { scrollLeft, clientWidth } = element;
      const now = { ...furtherOn(spikes, scrollLeft + clientWidth), away: scrollLeft > 0 };
      setSeen((before) => (before.howMany === now.howMany && before.nearest === now.nearest && before.away === now.away ? before : now));
    };
    // It also looks as soon as it begins.
    const sizes = new ResizeObserver(look);
    sizes.observe(element);
    element.addEventListener('scroll', look);
    return () => {
      sizes.disconnect();
      element.removeEventListener('scroll', look);
    };
  }, [scroller, spikes]);

  // The button that goes away does not take the focus with it.
  useLayoutEffect(() => {
    const buttonOf = (end: typeof today) => end.current?.querySelector('button');
    const [hidden, other] = away ? [howMany === 0 && further, today] : [today, further];
    if (hidden && buttonOf(hidden) === document.activeElement) buttonOf(other)?.focus({ preventScroll: true });
  }, [away, howMany]);

  const go = (left: number) =>
    scroller.current?.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });

  return (
    <div className={styles.ends}>
      <div ref={today} className={away ? '' : styles.hidden}>
        <Button type="button" onClick={() => go(0)}>
          {t('backToToday')}
        </Button>
      </div>
      <div ref={further} className={howMany > 0 ? '' : styles.hidden}>
        {/* The first one that is not seen goes where today was. */}
        <Button type="button" onClick={() => nearest !== null && go(nearest - nowAt)}>
          {t('further', { howMany })}
        </Button>
      </div>
    </div>
  );
}

/** With a mouse, a spike is bent by its tip, and the line is moved from anywhere else. A finger already scrolls it. */
function useDrag(scroller: React.RefObject<HTMLDivElement | null>, bend: ReturnType<typeof useBend>) {
  const [dragging, setDragging] = useState(false);
  const held = useRef<{ from: number; at: number; tipOf: Spike<Shown> | undefined } | null>(null);
  const hasMoved = useRef(false);

  const drag = {
    start: ({ pointerType, button, clientX }: React.PointerEvent, tipOf: Spike<Shown> | undefined) => {
      hasMoved.current = false;
      if (pointerType === 'mouse' && button === 0) held.current = { from: clientX, at: scroller.current!.scrollLeft, tipOf };
    },
    /** Whether the pointer is moving something. */
    move: ({ clientX, currentTarget, pointerId, buttons }: React.PointerEvent) => {
      if (!held.current) return false;
      if (buttons === 0) {
        drag.end();
        return false;
      }
      const { from, at, tipOf } = held.current;
      const moved = clientX - from;
      if (!hasMoved.current && Math.abs(moved) > 5) {
        hasMoved.current = true;
        // It goes on even if the pointer leaves the line.
        currentTarget.setPointerCapture(pointerId);
        setDragging(true);
      }
      if (hasMoved.current && tipOf) bend.pull(tipOf, moved);
      else if (hasMoved.current) scroller.current?.scrollTo({ left: at - moved, behavior: 'instant' });
      return true;
    },
    end: () => {
      held.current = null;
      bend.letGo();
      setDragging(false);
    },
    /** Whether what has just ended was a drag, and not a click. */
    moved: () => hasMoved.current,
  };
  return { drag, dragging };
}
