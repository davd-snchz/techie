import { star as shapeOf } from '../(timeline)/branch-shape';
import type { Look } from './look';
import type { Measure, Scene } from './scene';
import type { Star } from './star';

const longest = 30;
/** How many spots at the end of an Arm. */
const fading = 24;
const lineOfName = 17;
const lineOfCount = 17;

/** The points of each shape reach this far, and it is made as small as each Star. */
const drawnAt = 100;
type Shape = 'closing' | 'closing-soon' | 'opening' | 'event';

function shapes(): Record<Shape, Path2D> {
  const path = (reach: number, look: Omit<Parameters<typeof shapeOf>[2], 'y'>) => new Path2D(shapeOf(0, reach, { ...look, y: 0 }));
  return {
    closing: path(drawnAt, { points: 4, waist: 0.17 }),
    'closing-soon': path(drawnAt, { points: 4, waist: 0.17, minor: 0.45 }),
    opening: path(drawnAt, { points: 4, waist: 0.28 }),
    event: path(drawnAt * 0.8, { points: 12, waist: 0.4 }),
  };
}

function shapeFor({ name, daysLeft }: Star, week: number): Shape {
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

  function widthOf(words: string, font: string): number {
    const key = `${font} ${words}`;
    const known = widths.get(key);
    if (known !== undefined) return known;
    pen.font = font;
    const { width } = pen.measureText(words);
    widths.set(key, width);
    return width;
  }

  const measure: Measure = {
    name: ({ title, count }) => ({
      width: Math.max(widthOf(cut(title), fonts.name), widthOf(count, fonts.count)),
      height: lineOfName + lineOfCount,
    }),
    sign: (words) => ({ width: Math.max(widthOf(words, fonts.arm), widthOf(words, fonts.distance)), height: lineOfCount }),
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

  function paintStar({ star, x, y, reach }: Scene['stars'][number]) {
    const shape = shapeFor(star, look.week);
    const scale = reach / drawnAt;
    pen.save();
    pen.translate(x, y);
    pen.scale(scale, scale);
    pen.fillStyle = shape === 'opening' ? colours.ground : star.urgent ? colours.urgent : colours.text;
    pen.fill(paths[shape]);
    if (shape === 'opening') {
      pen.lineWidth = look.outline / scale;
      pen.strokeStyle = colours.text;
      pen.stroke(paths[shape]);
    }
    pen.restore();
  }

  function paintName({ star, box }: Scene['names'][number], isFirst: boolean) {
    // The first one may be over another Star: its words can be read, and as much of the Star as possible is seen.
    const put = isFirst ? writeClear : write;
    pen.textAlign = 'left';
    put(cut(star.title), box.left, box.top + lineOfName / 2, fonts.name, colours.text);
    put(star.count, box.left, box.top + lineOfName + lineOfCount / 2, fonts.count, star.urgent ? colours.urgent : colours.muted);
  }

  return {
    measure,

    /** What was measured before its font arrived is no longer true. */
    measureAgain: () => widths.clear(),

    /** Draws it all again, on a canvas with that many pixels in each one of the page. */
    paint(scene: Scene, density: number) {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, canvas.width, canvas.height);
      pen.setTransform(density, 0, 0, density, canvas.width / 2, canvas.height / 2);
      pen.textBaseline = 'middle';

      for (const arm of scene.arms) paintArm(arm);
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
      for (const star of scene.stars) paintStar(star);
      scene.names.forEach((name, index) => paintName(name, index === 0));

      pen.textAlign = 'center';
      for (const { kind, words, x, y } of scene.signs) {
        // The curve goes around the words, not through them.
        writeClear(words, x, y, fonts[kind], colours.muted);
      }
    },
  };
}

function cut(title: string): string {
  const letters = Array.from(title);
  return letters.length > longest ? `${letters.slice(0, longest - 2).join('').trimEnd()}…` : title;
}
