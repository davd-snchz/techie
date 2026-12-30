import { longestThread } from '@/rules/galaxy-pull';
import { star as shapeOf } from '../(timeline)/branch-shape';
import type { Look } from './look';
import { checkReach, type Measure, type Scene } from './scene';
import type { StarDate } from './star';

const longest = 30;
/** How many spots at the end of an Arm. */
const fading = 24;
const lineOfName = 17;
const lineOfCount = 17;

const snippet = { widest: 280, mostLines: 3, line: 20, padding: 8 };

/** The width of a blade where it starts. */
const bladeWidth = 10;
const threadWidth = 2;
/** What ties a Star that is pulled gets thinner as it stretches: from the first width to the second, in so many pixels. */
const tie = { thick: 3.4, thin: 1.2, stretched: longestThread };
/** The mark that a Star leaves in its place while it is pulled. */
const homeReach = 7;
/** The lines of a blade that is not open yet. */
const hatch = { apart: 7, width: 2, turned: (-35 * Math.PI) / 180 };
/** The same check as the icon, from its middle. */
const check = 'M-13 1L-5 10L13 -14L-6 1Z';
const checkDrawnAt = 13;

/** The points of each shape reach this far, and it is made as small as each Star. */
const drawnAt = 100;
type Shape = 'closing' | 'closing-soon' | 'opening' | 'event' | 'home';

function shapes(): Record<Shape, Path2D> {
  const path = (reach: number, look: Omit<Parameters<typeof shapeOf>[2], 'y'>) => new Path2D(shapeOf(0, reach, { ...look, y: 0 }));
  return {
    closing: path(drawnAt, { points: 4, waist: 0.17 }),
    'closing-soon': path(drawnAt, { points: 4, waist: 0.17, minor: 0.45 }),
    opening: path(drawnAt, { points: 4, waist: 0.28 }),
    event: path(drawnAt * 0.8, { points: 12, waist: 0.4 }),
    home: path(drawnAt, { points: 4, waist: 0.71 }),
  };
}

function shapeFor({ name, daysLeft }: Pick<StarDate, 'name' | 'daysLeft'>, week: number): Shape {
  if (name === 'opens') return 'opening';
  if (name === 'closes') return daysLeft <= week ? 'closing-soon' : 'closing';
  return 'event';
}

/** What draws on a canvas. It only knows how things look, never why they are where they are. */
export function createPainter(canvas: HTMLCanvasElement, look: Look) {
  const pen = canvas.getContext('2d')!;
  const paths = shapes();
  const { colours, fonts } = look;
  const widths = new Map<string, number>();
  const checkPath = new Path2D(check);

  function widthOf(words: string, font: string): number {
    const key = `${font} ${words}`;
    const known = widths.get(key);
    if (known !== undefined) return known;
    pen.font = font;
    const { width } = pen.measureText(words);
    widths.set(key, width);
    return width;
  }

  /** A title in the lines that it needs. What does not fit in the last one is cut. */
  function linesOf(title: string): string[] {
    const fits = (words: string) => widthOf(words, fonts.title) <= snippet.widest;
    const shortened = (words: string, end: string) => {
      const letters = Array.from(words);
      while (letters.length > 1 && !fits(letters.join('') + end)) letters.pop();
      return letters.join('').trimEnd() + end;
    };
    const lines: string[] = [];
    let rest = title;
    while (rest && lines.length < snippet.mostLines - 1 && !fits(rest)) {
      const most = shortened(rest, '');
      const space = most.length < rest.length && rest[most.length] !== ' ' ? most.lastIndexOf(' ') : most.length;
      // A word that is longer than a line is cut where it ends.
      const line = space > 0 ? most.slice(0, space) : most;
      lines.push(line);
      rest = rest.slice(line.length).trimStart();
    }
    if (rest) lines.push(fits(rest) ? rest : shortened(rest, '…'));
    return lines;
  }

  const measure: Measure = {
    name: ({ title, count }) => ({
      width: Math.max(widthOf(cut(title), fonts.name), widthOf(count, fonts.count)),
      height: lineOfName + lineOfCount,
    }),
    sign: (words) => ({ width: Math.max(widthOf(words, fonts.arm), widthOf(words, fonts.distance)), height: lineOfCount }),
    title: (words) => ({ width: widthOf(words, fonts.title) + 2 * snippet.padding, height: snippet.line + snippet.padding }),
    snippet: ({ title }, { count, exact }) => {
      const lines = linesOf(title);
      const widest = Math.max(...lines.map((words) => widthOf(words, fonts.title)), widthOf(count, fonts.count), widthOf(exact, fonts.count));
      return { width: widest + 2 * snippet.padding, height: lines.length * snippet.line + 2 * lineOfCount + snippet.padding };
    },
  };

  const line = (spots: { x: number; y: number }[], width: number, colour: string) => {
    pen.beginPath();
    for (const { x, y } of spots) pen.lineTo(x, y);
    pen.lineWidth = width;
    pen.strokeStyle = colour;
    pen.stroke();
  };

  /** It fades out towards its end, because the Galaxy goes on. */
  function paintArm(spots: { x: number; y: number }[]) {
    const whole = spots.length - fading;
    line(spots.slice(0, whole + 1), look.hairline, colours.line);
    for (let step = 0; step < fading - 1; step++) {
      pen.globalAlpha = 1 - (step + 1) / fading;
      line(spots.slice(whole + step, whole + step + 2), look.hairline, colours.line);
    }
    pen.globalAlpha = 1;
  }

  const write = (words: string, x: number, y: number, font: string, colour: string) => {
    pen.font = font;
    pen.fillStyle = colour;
    pen.fillText(words, x, y);
  };

  /** With nothing touching the letters. */
  const writeClear = (words: string, x: number, y: number, font: string, colour: string) => {
    pen.font = font;
    pen.lineWidth = 6;
    pen.lineJoin = 'round';
    pen.strokeStyle = colours.ground;
    pen.strokeText(words, x, y);
    pen.lineJoin = 'miter';
    write(words, x, y, font, colour);
  };

  /** Along its curve: thick where it starts and sharp at its date. */
  function paintBlade({ is, urgent, line: spine }: Scene['along'][number]) {
    const blade = new Path2D();
    const sides = [1, -1].map((side) =>
      spine.map(({ x, y, scale, left }, index) => {
        const [from, to] = [spine[Math.max(0, index - 1)]!, spine[Math.min(spine.length - 1, index + 1)]!];
        const half = ((bladeWidth * left) / 2 + 0.7) * scale * side;
        const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        return { x: x - ((to.y - from.y) / long) * half, y: y + ((to.x - from.x) / long) * half };
      }),
    );
    for (const { x, y } of [...sides[0]!, ...sides[1]!.reverse()]) blade.lineTo(x, y);
    blade.closePath();

    const colour = urgent ? colours.urgent : colours.text;
    const isHollow = is === 'not-open' || is === 'hollow';
    pen.fillStyle = isHollow ? colours.ground : colour;
    pen.fill(blade);
    if (is === 'not-open') paintHatch(blade, spine);
    if (!isHollow) return;
    pen.lineWidth = look.outline;
    pen.strokeStyle = colours.text;
    pen.stroke(blade);
  }

  function paintHatch(blade: Path2D, spine: { x: number; y: number }[]) {
    const far = Math.max(...spine.map(({ x, y }) => Math.hypot(x, y))) + bladeWidth;
    pen.save();
    pen.clip(blade);
    pen.rotate(hatch.turned);
    pen.fillStyle = colours.text;
    for (let x = -far; x < far; x += hatch.apart) pen.fillRect(x, -far, hatch.width, 2 * far);
    pen.restore();
  }

  function paintCheck({ x, y }: { x: number; y: number }) {
    pen.save();
    pen.translate(x, y);
    pen.scale(checkReach / checkDrawnAt, checkReach / checkDrawnAt);
    pen.fillStyle = colours.text;
    pen.fill(checkPath);
    pen.restore();
  }

  function paintTie({ from, to, far, urgent, quiet }: Scene['ties'][number]) {
    const colour = (quiet ? look.quiet.shape : colours)[urgent ? 'urgent' : 'text'];
    line([from, to], tie.thick - (tie.thick - tie.thin) * Math.min(1, far / tie.stretched), colour);
    const scale = homeReach / drawnAt;
    pen.save();
    pen.translate(from.x, from.y);
    pen.scale(scale, scale);
    pen.fillStyle = colours.ground;
    pen.fill(paths.home);
    pen.lineWidth = look.outline / scale;
    pen.stroke(paths.home);
    pen.restore();
  }

  function paintStar({ date, x, y, reach, quiet }: Scene['stars'][number]) {
    const { text, urgent } = quiet ? look.quiet.shape : colours;
    pen.save();
    pen.translate(x, y);
    paintShape(date, reach, text, urgent);
    pen.restore();
  }

  /** It is stretched towards the centre, which is what pulls it. */
  function paintFalling({ date, x, y, reach, long, wide }: Scene['falling'][number]) {
    const towards = Math.atan2(-y, -x);
    pen.save();
    pen.translate(x, y);
    pen.rotate(towards);
    pen.scale(long, wide);
    pen.rotate(-towards);
    paintShape(date, reach, colours.text, colours.urgent);
    pen.restore();
  }

  function paintShape(date: Pick<StarDate, 'name' | 'daysLeft' | 'urgent'>, reach: number, text: string, urgent: string) {
    const shape = shapeFor(date, look.week);
    const scale = reach / drawnAt;
    pen.scale(scale, scale);
    pen.fillStyle = shape === 'opening' ? colours.ground : date.urgent ? urgent : text;
    pen.fill(paths[shape]);
    if (shape === 'opening') {
      pen.lineWidth = look.outline / scale;
      pen.strokeStyle = text;
      pen.stroke(paths[shape]);
    }
  }

  /** It is round, because no Star is. */
  function paintFocus({ x, y, reach }: NonNullable<Scene['focused']>) {
    const { width, offset } = look.focus;
    pen.beginPath();
    pen.arc(x, y, reach + offset + width / 2, 0, 2 * Math.PI);
    pen.lineWidth = width;
    pen.strokeStyle = colours.focus;
    pen.stroke();
  }

  function paintName({ star, box, clear, quiet }: Scene['names'][number]) {
    // Over a Star its words can be read, and as much of the Star as possible is seen.
    const put = clear ? writeClear : write;
    const { text, muted, urgent } = quiet ? look.quiet.words : colours;
    pen.textAlign = 'left';
    put(cut(star.title), box.left, box.top + lineOfName / 2, fonts.name, text);
    put(star.count, box.left, box.top + lineOfName + lineOfCount / 2, fonts.count, star.urgent ? urgent : muted);
  }

  function paintSnippet({ star, date, box }: NonNullable<Scene['snippet']>) {
    pen.fillStyle = colours.ground;
    pen.fillRect(box.left, box.top, box.right - box.left, box.bottom - box.top);
    pen.textAlign = 'left';
    const left = box.left + snippet.padding;
    let top = box.top + snippet.padding / 2;
    const put = (words: string, height: number, font: string, colour: string) => {
      write(words, left, top + height / 2, font, colour);
      top += height;
    };
    for (const words of linesOf(star.title)) put(words, snippet.line, fonts.title, colours.text);
    put(date.count, lineOfCount, fonts.count, date.urgent ? colours.urgent : colours.text);
    put(date.exact, lineOfCount, fonts.count, colours.muted);
  }

  function paintPassed({ words, box }: NonNullable<Scene['passed']>) {
    pen.fillStyle = colours.ground;
    pen.fillRect(box.left, box.top, box.right - box.left, box.bottom - box.top);
    pen.textAlign = 'left';
    write(words, box.left + snippet.padding, (box.top + box.bottom) / 2, fonts.title, colours.text);
  }

  return {
    measure,

    /** What was measured before its font arrived is no longer true. */
    measureAgain: () => widths.clear(),

    /** Draws it all again, with its centre that far from the middle, on a canvas with `density` pixels in each one of the page. */
    paint(scene: Scene, moved: { x: number; y: number }, density: number) {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, canvas.width, canvas.height);
      pen.setTransform(density, 0, 0, density, canvas.width / 2 + moved.x * density, canvas.height / 2 + moved.y * density);
      pen.textBaseline = 'middle';

      for (const arm of scene.arms) paintArm(arm);
      // What leaves the Black Hole comes out from behind it.
      for (const along of scene.along) if (along.leavesTheHole) paintBlade(along);
      line(scene.ring.behind, look.hairline, colours.text);
      pen.beginPath();
      pen.arc(0, 0, scene.hole, 0, 2 * Math.PI);
      pen.fillStyle = colours.ground;
      pen.fill();
      pen.lineWidth = look.outline;
      pen.strokeStyle = colours.text;
      pen.stroke();
      line(scene.ring.before, look.hairline, colours.text);

      // Over the Black Hole too: a Star that closes today is never behind it.
      for (const tied of scene.ties) paintTie(tied);
      for (const star of scene.stars) if (!star.isChosen) paintStar(star);
      for (const along of scene.along) if (along.is === 'thread') line(along.line, threadWidth, colours.text);
      for (const along of scene.along) if (along.is !== 'thread' && !along.leavesTheHole) paintBlade(along);
      for (const star of scene.stars) if (star.isChosen) paintStar(star);
      if (scene.check) paintCheck(scene.check);
      for (const name of scene.names) paintName(name);

      pen.textAlign = 'center';
      for (const { kind, words, x, y } of scene.signs) {
        // The curve goes around the words, not through them.
        writeClear(words, x, y, fonts[kind], colours.muted);
      }
      // Only for a moment, so it is no trouble for the words.
      for (const star of scene.falling) paintFalling(star);
      if (scene.snippet) paintSnippet(scene.snippet);
      if (scene.passed) paintPassed(scene.passed);
      // With no room for its snippet apart from it, the ring is still whole.
      if (scene.focused) paintFocus(scene.focused);
    },
  };
}

function cut(title: string): string {
  const letters = Array.from(title);
  return letters.length > longest ? `${letters.slice(0, longest - 2).join('').trimEnd()}…` : title;
}
