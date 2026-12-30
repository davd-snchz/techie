import styles from './shapes.module.css';

/** How a star looks: `minor` puts shorter needles between its points. */
type StarLook = { points: number; waist: number; minor?: number };

/** The stars that mean something, as in `brand/templates/lib/`. The Timeline and the Galaxy draw the same ones. */
export const stars = {
  now: { points: 4, waist: 0.16, minor: 0.5 },
  closesToday: { points: 4, waist: 0.12, minor: 0.42 },
  /** It is hollow. */
  opening: { points: 4, waist: 0.28 },
  /** The burst. */
  event: { points: 12, waist: 0.5 },
} satisfies Record<string, StarLook>;

/** A star of straight needles, as the path that draws it. */
export function star(x: number, y: number, radius: number, { points, waist, minor }: StarLook): string {
  const needles = minor ? points * 2 : points;
  const at = (length: number, turn: number) => {
    const angle = turn * 2 * Math.PI - Math.PI / 2;
    return `${round(x + length * Math.cos(angle))} ${round(y + length * Math.sin(angle))}`;
  };
  const corners = Array.from({ length: needles }, (_, needle) => [
    at(minor && needle % 2 ? radius * minor : radius, needle / needles),
    at(radius * waist, (needle + 0.5) / needles),
  ]);
  return `M${corners.flat().join('L')}Z`;
}

/** The lines of what is not open yet, turned so many degrees. */
export const hatch = { apart: 7, width: 2, turned: -35 };

/** The pattern of those lines, for the `fill` of a shape. */
export function Hatch({ id }: { id: string }) {
  const { apart, width, turned } = hatch;
  return (
    <pattern id={id} width={apart} height={apart} patternUnits="userSpaceOnUse" patternTransform={`rotate(${turned})`}>
      <rect className={styles.ground} width={apart} height={apart} />
      <rect className={styles.line} width={width} height={apart} />
    </pattern>
  );
}

const round = (length: number) => Number(length.toFixed(2));
