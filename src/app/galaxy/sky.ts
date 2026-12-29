import { movedApart, periods, radiusOf } from '@/rules/galaxy';
import type { Box, Side } from '@/rules/galaxy-names';
import { starScale, unitOf, usualSlant, type View } from './camera';
import { reachOf, readLook } from './look';
import { createPainter } from './paint';
import { compose, type Signs } from './scene';
import type { Star } from './star';

type Options = {
  /** Nothing is written when there is nothing to say. */
  signs: Signs | null;
  /** With less motion, every change jumps to its result. */
  still: () => boolean;
};

export type Sky = {
  /** Which Stars there are, in the order of who speaks first. */
  show: (stars: readonly Star[]) => void;
  /** How many days fit. The Stars go to their new place along their Arms. */
  fit: (days: number) => void;
  close: () => void;
};

/** How fast the zoom reaches where it goes: the part of the way that is left after a second is e to the minus this. */
const eagerness = 7;
/** In the middle of a gesture, the Stars wait this long without another change to move apart, in milliseconds. */
const pause = 120;

/**
 * The Galaxy on its canvas, over time. It holds where each Star is and where it is going, and it asks for a frame
 * only while something moves: at rest, and in a hidden tab, nothing runs.
 */
export function openSky(canvas: HTMLCanvasElement, { signs, still }: Options): Sky {
  const look = readLook(canvas);
  const painter = createPainter(canvas, look);

  let view: View = { turned: 0, slant: usualSlant(0), width: 0, height: 0 };
  let covered: Box[] = [];
  let density = 1;

  let floating: { star: Star; reach: number; push: number; pushTo: number }[] = [];
  let sides = new Map<string, Side>();
  let daysThatFit = periods.week;
  let daysToFit = periods.week;
  /** The zoom has changed since the last frame. */
  let changed = false;
  let lastChange = -Infinity;
  /** The Stars are still apart as it was needed before the last change. */
  let crowded = false;

  let frame: number | null = null;
  let lastFrame: number | null = null;

  /** The heavy part, which is done once for each change and never in every frame. */
  function moveApart() {
    crowded = false;
    // The disc leans, and what is one behind the other looks closer than it is.
    const inDisc = starScale(view) / unitOf(view) / Math.cos(usualSlant(view.width));
    const pushes = movedApart(floating.map(({ star, reach }) => ({ arm: star.arm, daysLeft: star.daysLeft, reach: reach * inDisc })), daysToFit);
    floating.forEach((each, index) => (each.pushTo = pushes[index]!));
  }

  function settle() {
    daysThatFit = daysToFit;
    for (const each of floating) each.push = each.pushTo;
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
      settle();
      return crowded;
    }
    const seconds = lastFrame === null ? 1 / 60 : Math.min(0.05, (time - lastFrame) / 1000);
    const step = 1 - Math.exp(-seconds * eagerness);
    daysThatFit *= (daysToFit / daysThatFit) ** step;
    let away = Math.abs(Math.log(daysToFit / daysThatFit)) * 1000;
    for (const each of floating) {
      each.push += (each.pushTo - each.push) * step;
      away = Math.max(away, Math.abs(each.pushTo - each.push));
    }
    if (away > 0.5) return true;
    settle();
    return crowded;
  }

  function draw() {
    if (view.width === 0 || view.height === 0) return;
    const scene = compose({
      view,
      daysThatFit,
      floating: floating.map(({ star, reach, push }) => ({ star, reach, radius: radiusOf(star.daysLeft, daysThatFit) + push })),
      signs,
      measure: painter.measure,
      covered,
      sides,
    });
    sides = new Map(scene.names.map(({ star, side }) => [star.id, side]));
    painter.paint(scene, density);
  }

  function onFrame(time: number) {
    frame = null;
    const moves = advance(time);
    lastFrame = moves ? time : null;
    draw();
    if (moves) wake();
  }

  function wake() {
    if (frame === null && document.visibilityState === 'visible') frame = requestAnimationFrame(onFrame);
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') return wake();
    if (frame !== null) cancelAnimationFrame(frame);
    frame = lastFrame = null;
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    density = window.devicePixelRatio;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    view = { ...view, width, height, slant: usualSlant(width) };
    measureCovered();
    moveApart();
    settle();
    // Changing its size has emptied the canvas, so it does not wait for a frame.
    draw();
  }

  /** What is beside the canvas is over it. */
  function measureCovered() {
    const { left, top } = canvas.getBoundingClientRect();
    const beside = [...(canvas.parentElement?.children ?? [])].filter((element) => element !== canvas);
    covered = beside.map((element) => {
      const box = element.getBoundingClientRect();
      const [x, y] = [box.left - left - view.width / 2, box.top - top - view.height / 2];
      return { left: x, top: y, right: x + box.width, bottom: y + box.height };
    });
  }

  function onFonts() {
    painter.measureAgain();
    measureCovered();
    wake();
  }

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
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
    show(stars) {
      const before = new Map(floating.map((each) => [each.star.id, each]));
      floating = stars.map((star) => ({ star, reach: reachOf(star.daysLeft, look), push: before.get(star.id)?.push ?? 0, pushTo: 0 }));
      measureCovered();
      moveApart();
      if (before.size === 0) settle();
      wake();
    },
    fit(days) {
      if (days === daysToFit) return;
      daysToFit = days;
      changed = true;
      wake();
    },
    close() {
      if (frame !== null) cancelAnimationFrame(frame);
      sizes.disconnect();
      screen?.removeEventListener('change', onScreen);
      document.removeEventListener('visibilitychange', onVisibility);
      document.fonts.removeEventListener('loadingdone', onFonts);
    },
  };
}
