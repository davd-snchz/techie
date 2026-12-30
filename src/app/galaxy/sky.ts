import { closer, hole, movedApart, periods, radiusOf, type Spot } from '@/rules/galaxy';
import { isInside, type Box } from '@/rules/galaxy-names';
import { longestThread, swing, type Pull } from '@/rules/galaxy-pull';
import { atFirst, droppedBy, keepUp, startAgain, turnAgain, type Dropped } from '@/rules/galaxy-smooth';
import { dragged, turnSpeed } from '@/rules/galaxy-turn';
import { isPhone, starScale, unitOf, usualSlant, type View } from './camera';
import { createFalls, type Fallen } from './falls';
import type { Hand } from './gestures';
import { reachOf, readLook } from './look';
import { createPainter } from './paint';
import { areSeen, compose, homeOf, isInHole, isSeen, isWithinTheArms, near, otherStarsOf, pointedAt, starAt, type Floating, type Scene, type Signs, type StarKey } from './scene';
import type { Focused, Star, StarDate } from './star';

type Options = {
  /** With less motion, every change jumps to its result. */
  still: () => boolean;
  /** Says how many days fit from now on, whether the person chose it or a Star took it there. */
  onFit: (days: number) => void;
  /** Whether pressing the Black Hole does something. */
  opensHole: boolean;
  /** Told of each frame that counts: how long after the one before it came, in milliseconds, and what is dropped. Only to measure it. */
  onMeasure?: OnMeasure;
};

export type OnMeasure = (milliseconds: number, dropped: readonly Dropped[]) => void;

export type Sky = {
  /** The words that are not of any Star, or none when there is nothing to say, and what the Black Hole says. */
  write: (signs: Signs | null, passed: string) => void;
  /** How many minutes each turn takes, or none if it does not turn by itself, and whether the Arms are drawn. */
  set: (options: { minutesPerTurn: number | null; lines: boolean }) => void;
  /** Which Stars there are, in the order of who speaks first. Those that are `back` had passed, and come out of the Black Hole. */
  show: (stars: readonly Star[], back: ReadonlySet<string>) => void;
  /**
   * Takes the Stars that have passed into the Black Hole: from where they are or, if they passed while nobody was
   * looking, from close to it. `done` is called when all of them have fallen.
   */
  swallow: (fallen: readonly Fallen[], done: () => void) => void;
  /** What is beside the canvas has changed its size. */
  measureAgain: () => void;
  /** The person chooses how many days fit. The Stars go to their new place along their Arms. */
  fit: (days: number) => void;
  /** The person comes closer by a factor. */
  zoom: (factor: number) => void;
  /**
   * Which Opportunity is selected, if any. What is over the canvas has to be already there. If one of its dates does
   * not fit, the Galaxy moves away until all of them do, and comes back when it is no longer selected.
   */
  select: (id: string | null, panel: HTMLElement | null) => void;
  /**
   * What has the keyboard, if anything of the Galaxy has. A Star that is off the screen is brought into sight: the
   * Galaxy moves away, and comes back when it leaves.
   */
  focus: (on: Focused | null) => void;
  /** Where the mouse is, from the corner of the canvas. */
  point: (spot: Spot | null) => void;
  /** The mouse holds the Star at a place, if there is one that can be pulled. */
  take: (spot: Spot) => boolean;
  /** Takes the Star that it holds to a place. */
  pull: (spot: Spot) => void;
  /** The hand drags the background so many pixels to the right and down. */
  turn: (across: number, down: number) => void;
  /** The hand opens: a Star that was pulled springs back, and the Galaxy turns by itself again. */
  letGo: () => void;
  /** The Opportunity at a place, by its Star or its name. */
  at: (spot: Spot, hand: Hand) => string | null;
  /** Whether the Black Hole is at a place. */
  isHole: (spot: Spot) => boolean;
  close: () => void;
};

/** How fast the zoom reaches where it goes: the part of the way that is left after a second is e to the minus this. */
const eagerness = 7;
/** The same, for how fast the turn slows down and speeds up. */
const calming = 3;
/** Slower than this, in radians a second, it has stopped. */
const stopped = 0.001;
/** After a pause no more than this goes by for the turn, in seconds. */
const longestPause = 0.25;
/** The dates of the one that is selected fit for as long as the Galaxy turns this much: at that speed, more than a minute. */
const ahead = { turned: Math.PI / 6, looks: 5 };
/** In the middle of a gesture, the Stars wait this long without another change to move apart, in milliseconds. */
const pause = 120;
/** The Star of the one that is selected is larger, and neither it nor those of its other dates are ever tiny. */
const chosen = { larger: 1.4, least: 20, leastOfOthers: 14 };
/** How many days are left for a Star that has passed while nobody was looking, when it begins to fall. */
const justBefore = 1;
/** How many days fit, at most, for a date that is very far away. Everything is then next to the Black Hole. */
const furthestAway = 100_000;
/** Without its sharpness, the canvas has at most these pixels in each one of the page. The names are still read well. */
const leastSharp = 1.5;
/** How many times the heavy part is done, at most, to see how far away is enough. */
const mostTries = 10;

/**
 * `push` is how far it is moved along its Arm so as not to touch another, and `pushTo` how far it is going to be.
 * `pull` is how far it is from its place on the screen, by the hand or by another Star.
 */
type Moving = { star: Star; date: StarDate; reach: number; push: number; pushTo: number; pull: Pull | null };

/**
 * Something that is kept in sight, unless the person has changed the zoom since. If they have turned the Galaxy, what
 * they see is what they want to see, so it stays with the days that fitted then.
 */
type InSight = { zoomed: boolean; turnedWith: number | null };
const untouched: InSight = { zoomed: false, turnedWith: null };

/**
 * The Galaxy on its canvas, over time. It holds where each Star is and where it is going, and it asks for a frame
 * only while something moves: at rest, in a hidden tab, and out of sight in a longer page, nothing runs.
 */
export function openSky(canvas: HTMLCanvasElement, { still, onFit, opensHole, onMeasure }: Options): Sky {
  const look = readLook(canvas);
  const painter = createPainter(canvas, look);
  const falls = createFalls(look);

  let signs: Signs | null = null;
  let passed = '';
  let view: View = { turned: 0, slant: usualSlant(0), width: 0, height: 0, moved: { x: 0, y: 0 } };
  /** Where the disc is going, to make room for the panel. */
  let movedTo: Spot = { x: 0, y: 0 };
  let covered: Box[] = [];
  let density = 1;
  /** The person has changed how much it leans. */
  let leaned = false;

  let minutesPerTurn: number | null = null;
  let lines = true;
  /** How fast it turns by itself, in radians a second. */
  let speed = 0;
  /** The hand has the background. */
  let dragging = false;
  /** The Star in the hand. Once it is pulled, `spot` is where the hand is, and `grip` how far from the middle of the Star. */
  let held: (StarKey & { pulled: { spot: Spot; grip: Spot } | null }) | null = null;

  let floating: Moving[] = [];
  /** The one that is selected, with the Stars that only appear for it. */
  let selected: (InSight & { id: string; others: Moving[]; panel: HTMLElement | null }) | null = null;
  /** What has the keyboard. */
  let focused: (InSight & { on: Focused }) | null = null;
  let pointer: Spot | null = null;
  let seen: Scene | null = null;
  /** The days that fit for the person, while a Star that is selected or focused needs more. */
  let own: number = periods.week;
  /** Having turned this much, what is kept in sight may no longer be. */
  let fitsUntil = Infinity;
  let daysThatFit = periods.week;
  let daysToFit = periods.week;
  /** The zoom has changed since the last frame. */
  let changed = false;
  let lastChange = -Infinity;
  /** The Stars are still apart as it was needed before the last change. */
  let crowded = false;

  /**
   * How far the Stars are moved for each number of days that has been asked. The keyboard goes through many that need the
   * same. It is forgotten when the Stars, or what they take, are others.
   */
  const apart = new Map<number, number[]>();

  let isClosed = false;
  /** The page has not been scrolled away from it. */
  let isInSight = true;
  let frame: number | null = null;
  let lastFrame: number | null = null;
  /** Something has to be drawn in the next frame. */
  let isDue = false;
  /** The frame before, drawn or not, if they come one after another. */
  let lastBeat: number | null = null;
  let pace = atFirst;
  const isDropped = (what: Dropped) => droppedBy(pace).includes(what);

  /** How much a Star takes in the disc for what it reaches. The disc leans, and what is one behind the other looks closer than it is. */
  const reachInDisc = () => starScale(view) / unitOf(view) / Math.cos(usualSlant(view.width));

  /** The heavy part, which is done once for each change and never in every frame. */
  function pushesFor(days: number): { floating: number[]; others: number[] } {
    const inDisc = reachInDisc();
    const bodies = (stars: Moving[]) => stars.map(({ star, date, reach }) => ({ arm: star.arm, daysLeft: date.daysLeft, reach: reach * inDisc }));
    const there = bodies(floating);
    if (!apart.has(days)) apart.set(days, movedApart(there, days));
    const pushes = apart.get(days)!;
    const others = selected ? bodies(selected.others) : [];
    return { floating: pushes, others: movedApart(others, days, there.map((body, index) => ({ ...body, push: pushes[index]! }))) };
  }

  function moveApart() {
    crowded = false;
    const pushes = pushesFor(daysToFit);
    floating.forEach((each, index) => (each.pushTo = pushes.floating[index]!));
    selected?.others.forEach((each, index) => (each.pushTo = pushes.others[index]!));
  }

  const moving = () => [...floating, ...(selected?.others ?? [])];

  function settle() {
    daysThatFit = daysToFit;
    view = { ...view, moved: movedTo };
    for (const each of moving()) each.push = each.pushTo;
  }

  const floatingAt = ({ star, date, reach }: Moving, push: number, days: number): Floating => ({ star, date, reach, radius: radiusOf(date.daysLeft, days) + push });
  const nowAt = (each: Moving): Floating => ({ ...floatingAt(each, each.push, daysThatFit), pulled: each.pull });

  const turnsByItself = () => minutesPerTurn !== null && !still() && !isDropped('turn');

  /** The zoom that is asked for or, if an Opportunity cannot be seen with it, just far enough: all its dates if it is the one that is selected, or only its Star. */
  function daysNeeded(own: number, id: string, whole: boolean): number {
    const index = floating.findIndex(({ star }) => star.id === id);
    if (index < 0 || view.width === 0) return own;
    const others = whole && selected ? selected.others : [];
    const looks = Array.from({ length: turnsByItself() ? ahead.looks : 1 }, (_, look) => ({ ...view, moved: movedTo, turned: view.turned + (ahead.turned * look) / (ahead.looks - 1) }));
    /** Whether all of them would be seen, each in its exact place or moved by its push. */
    const wouldBeSeen = (days: number, covered: Box[], pushes?: { floating: number[]; others: number[] }) => {
      const stars = [floatingAt(floating[index]!, pushes?.floating[index] ?? 0, days), ...others.map((each, other) => floatingAt(each, pushes?.others[other] ?? 0, days))];
      return looks.every((view) => (whole ? areSeen(stars, { view, daysThatFit: days, covered }) : isSeen(stars[0]!, { view, covered })));
    };
    let tries = mostTries;
    for (let days = own, step = 1.08; days < furthestAway; days *= step) {
      // What does not fit in its exact place is not worth the heavy part.
      if (!wouldBeSeen(days, covered)) continue;
      if (tries-- <= 0 || wouldBeSeen(days, covered, pushesFor(days))) return days;
      // The arrows go from one Star to the next, so for only one it does not look for the least that is enough.
      if (!whole) step = 1.25;
    }
    // With so little room that something is always over one of them, at least they are on the screen.
    for (let days = own; days < furthestAway; days *= 1.08) if (wouldBeSeen(days, [])) return days;
    return own;
  }

  function goTo(days: number) {
    if (days === daysToFit) return;
    daysToFit = days;
    changed = true;
    onFit(days);
    wake();
  }

  function byHand(days: number) {
    own = days;
    // A gesture asks for many numbers of days, and never again for most.
    apart.clear();
    for (const kept of [selected, focused]) if (kept) kept.zoomed = true;
    goTo(days);
  }

  /** The disc goes to the middle of what the panel leaves: above it on a phone, and beside it on a wide screen. */
  function makeRoom() {
    const panel = selected?.panel;
    if (!panel) movedTo = { x: 0, y: 0 };
    else if (isPhone(view)) {
      const above = covered.filter(({ left, top, right }) => left < 0 && right > 0 && top < -view.height / 4).map(({ bottom }) => bottom + view.height / 2);
      movedTo = { x: 0, y: (Math.max(0, ...above) - panel.offsetHeight) / 2 };
    } else movedTo = { x: (panel.offsetLeft + panel.offsetWidth) / 2, y: 0 };
  }

  /** Moves everything on, and says whether there is still something to move. */
  function advance(time: number): boolean {
    if (changed) {
      changed = false;
      // A change on its own is answered at once. In a gesture there are many, and only the last one counts.
      crowded = true;
      if (time - lastChange > pause) moveApart();
      lastChange = time;
    } else if (crowded && time - lastChange > pause) moveApart();

    if (still()) {
      speed = 0;
      held = null;
      for (const each of moving()) each.pull = null;
      settle();
      return crowded;
    }
    const passed = lastFrame === null ? 1 / 60 : (time - lastFrame) / 1000;
    const turns = turnOn(Math.min(longestPause, passed));
    const swings = swingOn(passed);
    return approach(Math.min(0.05, passed)) || turns || swings;
  }

  /** Turns it by itself, and says whether it goes on turning. In the hand, only the hand turns it. */
  function turnOn(seconds: number): boolean {
    if (dragging) {
      speed = 0;
      return false;
    }
    const goal = minutesPerTurn === null || isDropped('turn') ? 0 : turnSpeed(minutesPerTurn, !!(selected || held || seen?.pointed || starFocused()));
    speed += (goal - speed) * (1 - Math.exp(-seconds * calming));
    if (goal === 0 && speed < stopped) speed = 0;
    view = { ...view, turned: view.turned + speed * seconds };
    if ((selected || starFocused()) && view.turned > fitsUntil) refit(daysToFit);
    return speed > 0;
  }

  const starFocused = (): string | null => (focused && focused.on !== 'hole' ? focused.on.id : null);

  /** Moves the Stars that are out of their places, and says whether there is any. */
  function swingOn(seconds: number): boolean {
    if (!held?.pulled && !moving().some(({ pull }) => pull)) return false;
    const stars = moving().filter((each) => isWithinTheArms(nowAt(each)));
    const tied = stars.map((each) => {
      const { x, y, reach } = homeOf(nowAt(each), view);
      return { home: { x, y }, reach, pull: each.pull };
    });
    const index = stars.findIndex(isHeld);
    const { home } = tied[index] ?? {};
    const hand = held?.pulled && fromCentre(held.pulled.spot);
    const to = home && hand && { x: hand.x - held!.pulled!.grip.x - home.x, y: hand.y - held!.pulled!.grip.y - home.y };
    const pulls = swing(tied, to ? { index, to } : null, seconds, longestThread * starScale(view), !isDropped('collisions'));
    // One that has gone out of the Galaxy with the zoom has no thread to come back on.
    for (const each of moving()) each.pull = null;
    stars.forEach((each, index) => (each.pull = pulls[index]!));
    return pulls.some(Boolean);
  }

  const isHeld = ({ star, date }: { star: Star; date: StarDate }) => star.id === held?.id && date.name === held.date;

  /** Brings the zoom, the disc and the Stars closer to where they go, and says whether they are still on their way. */
  function approach(seconds: number): boolean {
    const step = 1 - Math.exp(-seconds * eagerness);
    daysThatFit *= (daysToFit / daysThatFit) ** step;
    let away = Math.abs(Math.log(daysToFit / daysThatFit)) * 1000;
    const { x, y } = view.moved;
    const next = { x: x + (movedTo.x - x) * step, y: y + (movedTo.y - y) * step };
    view = { ...view, moved: next };
    away = Math.max(away, Math.hypot(movedTo.x - next.x, movedTo.y - next.y));
    for (const each of moving()) {
      each.push += (each.pushTo - each.push) * step;
      away = Math.max(away, Math.abs(each.pushTo - each.push));
    }
    if (away > 0.5) return true;
    settle();
    return crowded;
  }

  function draw() {
    if (view.width === 0 || view.height === 0) return;
    seen = compose({
      view,
      daysThatFit,
      floating: floating.map(nowAt),
      selected: selected && { id: selected.id, others: selected.others.map(nowAt) },
      falling: falls.now(),
      passed,
      pointer: pointer && !dragging ? fromCentre(pointer) : null,
      focused: focused?.on ?? null,
      ring: look.focus.offset + look.focus.width,
      held,
      lines,
      turns: speed > 0 || dragging,
      signs,
      measure: painter.measure,
      covered,
      before: seen,
    });
    const hand = dragging || held?.pulled ? 'grabbing' : seen.pointed || (opensHole && seen.overHole) ? 'pointer' : 'grab';
    canvas.style.cursor = floating.length > 0 || seen.overHole ? hand : '';
    painter.paint(seen, view.moved, density);
  }

  /** From the corner of the canvas to the centre of the Galaxy, where it is now. */
  const fromCentre = ({ x, y }: Spot): Spot => ({ x: x - view.width / 2 - view.moved.x, y: y - view.height / 2 - view.moved.y });

  const isOverHole = (spot: Spot | null): boolean => !!spot && !!seen && isInHole(seen, fromCentre(spot));

  function onFrame(time: number) {
    frame = null;
    if (lastBeat !== null) followPace(time - lastBeat);
    if (isDue) {
      isDue = false;
      const falling = fall(time);
      const moves = advance(time) || falling;
      lastFrame = moves ? time : null;
      draw();
      if (moves) wake();
    }
    // A hand that turns it may stop at any moment, so the frames go on, with nothing drawn, to know how long each one takes.
    if (dragging) ask();
    lastBeat = frame === null ? null : time;
  }

  /** Drops something if it cannot keep up. While the page is loading, it is slow for other reasons. */
  function followPace(milliseconds: number) {
    const before = pace;
    pace = document.readyState === 'complete' ? keepUp(pace, milliseconds) : startAgain(pace);
    if (pace.settling <= 0) onMeasure?.(milliseconds, droppedBy(pace));
    if (pace.dropped === before.dropped) return;
    if (isDropped('sharpness') && density > leastSharp) {
      sharpen();
      isDue = true;
    }
  }

  /** Moves on the Stars that fall, and says whether there are more. */
  function fall(time: number): boolean {
    if (!still()) return falls.advance(lastFrame === null ? 0 : Math.min(0.05, (time - lastFrame) / 1000));
    falls.finish();
    return false;
  }

  function wake() {
    isDue = true;
    ask();
  }

  function ask() {
    if (!isClosed && isSeenNow() && frame === null) frame = requestAnimationFrame(onFrame);
  }

  const isSeenNow = () => isInSight && document.visibilityState === 'visible';

  function onVisibility() {
    if (isSeenNow()) return wake();
    if (frame !== null) cancelAnimationFrame(frame);
    frame = lastFrame = lastBeat = null;
    pace = startAgain(pace);
  }

  /** Gives the canvas its pixels, which empties it. */
  function sharpen() {
    density = isDropped('sharpness') ? Math.min(leastSharp, window.devicePixelRatio) : window.devicePixelRatio;
    canvas.width = Math.round(canvas.clientWidth * density);
    canvas.height = Math.round(canvas.clientHeight * density);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    sharpen();
    apart.clear();
    if (isPhone({ width }) !== isPhone(view)) leaned = false;
    view = { ...view, width, height, slant: leaned ? view.slant : usualSlant(width) };
    measureCovered();
    makeRoom();
    refit();
    moveApart();
    changed = false;
    settle();
    // Changing its size has emptied the canvas, so it does not wait for a frame.
    draw();
  }

  function refit(from = own) {
    fitsUntil = view.turned + (turnsByItself() ? ahead.turned : 0);
    const star = starFocused();
    const kept = [selected && { ...selected, whole: true }, focused && star ? { ...focused, id: star, whole: false } : null].flatMap((one) => (one && !one.zoomed ? [one] : []));
    const least = Math.max(from, ...kept.map((one) => one.turnedWith ?? 0));
    goTo(kept.reduce((days, one) => (one.turnedWith === null ? daysNeeded(days, one.id, one.whole) : days), least));
  }

  /** What is beside the canvas is over it. It is measured where it stays, even if it is still moving there. */
  function measureCovered() {
    const beside = [...(canvas.parentElement?.children ?? [])].filter((element) => element instanceof HTMLElement && element !== canvas);
    covered = (beside as HTMLElement[]).map(({ offsetLeft, offsetTop, offsetWidth, offsetHeight }) => {
      const [x, y] = [offsetLeft - view.width / 2, offsetTop - view.height / 2];
      return { left: x, top: y, right: x + offsetWidth, bottom: y + offsetHeight };
    });
  }

  function onScreenAgain() {
    measureCovered();
    makeRoom();
    refit();
    moveApart();
    wake();
  }

  function onFonts() {
    painter.measureAgain();
    onScreenAgain();
  }

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const sight = new IntersectionObserver((changes) => {
    isInSight = changes.at(-1)!.isIntersecting;
    onVisibility();
  });
  sight.observe(canvas);
  // Another screen may have more pixels without the page changing its size.
  let screen: MediaQueryList | null = null;
  function followScreen() {
    screen?.removeEventListener('change', onScreen);
    screen = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    screen.addEventListener('change', onScreen);
  }
  function onScreen() {
    followScreen();
    resize();
  }
  followScreen();
  document.addEventListener('visibilitychange', onVisibility);
  document.fonts.addEventListener('loadingdone', onFonts);

  return {
    set(options) {
      if (minutesPerTurn === null && options.minutesPerTurn !== null) pace = turnAgain(pace);
      ({ minutesPerTurn, lines } = options);
      wake();
    },
    show(stars, back) {
      const before = new Map(floating.map((each) => [each.star.id, each]));
      apart.clear();
      floating = stars.map((star) => ({ star, date: star, reach: reachOf(star.daysLeft, look), push: before.get(star.id)?.push ?? (back.has(star.id) ? hole - radiusOf(star.daysLeft, daysThatFit) : 0), pushTo: 0, pull: before.get(star.id)?.pull ?? null }));
      measureCovered();
      if (starFocused()) refit();
      moveApart();
      if (before.size === 0 && back.size === 0) settle();
      wake();
    },
    swallow(fallen, done) {
      if (fallen.length === 0) return done();
      const ids = new Set(fallen.map(({ id }) => id));
      const there = new Map(floating.map((each) => [each.star.id, each]));
      apart.clear();
      floating = floating.filter(({ star }) => !ids.has(star.id));
      moveApart();
      // Those that nobody saw pass begin apart from the others, and from each other.
      const inDisc = reachInDisc();
      const reach = reachOf(0, look);
      const bodies = floating.map(({ star, date, reach, pushTo }) => ({ arm: star.arm, daysLeft: date.daysLeft, reach: reach * inDisc, push: pushTo }));
      const unseen = fallen.filter(({ id }) => !there.has(id));
      const pushes = movedApart(unseen.map(({ arm }) => ({ arm, daysLeft: justBefore, reach: reach * inDisc })), daysThatFit, bodies);
      falls.begin(
        fallen.map(({ id, arm, name }) => {
          const own = there.get(id);
          const radius = own ? floatingAt(own, own.push, daysThatFit).radius : radiusOf(justBefore, daysThatFit) + pushes[unseen.findIndex((one) => one.id === id)]!;
          return { arm, date: { name, daysLeft: 0, urgent: false }, radius, reach: own?.reach ?? reach };
        }),
        done,
      );
      wake();
    },
    measureAgain: onScreenAgain,
    write(words, howManyPassed) {
      signs = words;
      passed = howManyPassed;
      wake();
    },
    fit: byHand,
    zoom: (factor) => byHand(closer(daysToFit, factor)),
    select(id, panel) {
      const star = id === null ? undefined : floating.find((each) => each.star.id === id)?.star;
      if (!star && !selected) return;
      const { zoomed, turnedWith } = selected && selected.id === star?.id ? selected : untouched;
      apart.clear();
      const before = new Map(selected?.id === star?.id ? selected?.others.map((each) => [each.date.name, each]) : []);
      for (const each of floating) {
        const reach = reachOf(each.date.daysLeft, look);
        each.reach = each.star === star ? Math.max(reach * chosen.larger, chosen.least) : reach;
      }
      selected = star
        ? {
            id: star.id,
            zoomed,
            turnedWith,
            others: otherStarsOf(star).map((date) => ({ star, date, reach: Math.max(reachOf(date.daysLeft, look), chosen.leastOfOthers), push: before.get(date.name)?.push ?? 0, pushTo: 0, pull: before.get(date.name)?.pull ?? null })),
            panel,
          }
        : null;
      onScreenAgain();
    },
    focus(on) {
      if (!on && !focused) return;
      focused = on && { ...untouched, on };
      // The last thing that the person has used is the one that speaks.
      if (on) pointer = null;
      refit();
      wake();
    },
    point(spot) {
      pointer = spot;
      if (dragging || held) return;
      const pointed = spot && seen && !isOverHole(spot) ? pointedAt(seen.stars, fromCentre(spot)) : null;
      if (pointed?.star !== seen?.pointed?.star || pointed?.date !== seen?.pointed?.date || isOverHole(spot) !== !!seen?.overHole) wake();
    },
    take(spot) {
      const star = !still() && seen && !isOverHole(spot) && starAt(seen.stars, fromCentre(spot), near.mouse);
      if (!star) return false;
      held = { id: star.star.id, date: star.date.name, pulled: null };
      wake();
      return true;
    },
    pull(spot) {
      if (!held) return;
      const star = seen?.stars.find(isHeld);
      if (!held.pulled && star) {
        const { x, y } = fromCentre(spot);
        held.pulled = { spot, grip: { x: x - star.x, y: y - star.y } };
      } else if (held.pulled) held.pulled.spot = spot;
      wake();
    },
    turn(across, down) {
      dragging = leaned = true;
      for (const kept of [selected, focused]) if (kept) kept.turnedWith ??= daysToFit;
      view = { ...view, ...dragged(view, across, down) };
      wake();
    },
    letGo() {
      dragging = false;
      held = null;
      wake();
    },
    at(spot, hand) {
      if (!seen) return null;
      const place = fromCentre(spot);
      const star = starAt(seen.stars, place, near[hand]);
      const named = seen.names.find(({ box }) => isInside({ left: place.x, right: place.x, top: place.y, bottom: place.y }, box));
      return (star ?? named)?.star.id ?? null;
    },
    isHole: isOverHole,
    close() {
      isClosed = true;
      if (frame !== null) cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      screen?.removeEventListener('change', onScreen);
      document.removeEventListener('visibilitychange', onVisibility);
      document.fonts.removeEventListener('loadingdone', onFonts);
    },
  };
}
