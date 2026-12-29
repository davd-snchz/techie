import type { Spot } from '@/rules/galaxy';

/** With what something is done. A finger is wider, and points at nothing until it touches. */
export type Hand = 'mouse' | 'touch';

type Answers = {
  /** Comes closer by a factor: 2 puts everything twice as far from the Black Hole. */
  zoom: (factor: number) => void;
  /** Where the mouse is, from the corner of the canvas, or that it has left. */
  point: (spot: Spot | null) => void;
  /** Pressing and letting go in the same place. */
  press: (spot: Spot, hand: Hand) => void;
};

const aLine = 16;
/** What a hand may move without meaning to, in pixels. */
const still = 6;

/** What a mouse or the fingers do on the canvas. */
export function listenToHands(canvas: HTMLCanvasElement, { zoom, point, press }: Answers): () => void {
  const fingers = new Map<number, Spot>();
  /** Where the one that may be a press began. */
  let pressed: (Spot & { pointerId: number }) | null = null;

  function apart(): number {
    const [one, other] = [...fingers.values()];
    return one && other ? Math.max(1, Math.hypot(one.x - other.x, one.y - other.y)) : 0;
  }

  const handOf = ({ pointerType }: PointerEvent): Hand => (pointerType === 'touch' ? 'touch' : 'mouse');

  function onWheel(event: WheelEvent) {
    event.preventDefault();
    const pixels = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : event.deltaY * aLine;
    zoom(Math.exp(-pixels * 0.0015));
  }

  function onDown(event: PointerEvent) {
    const { pointerId, offsetX: x, offsetY: y } = event;
    // A second finger means something else.
    pressed = fingers.size > 0 || event.button !== 0 ? null : { pointerId, x, y };
    if (event.pointerType === 'mouse') return;
    canvas.setPointerCapture(pointerId);
    fingers.set(pointerId, { x, y });
  }

  function onMove(event: PointerEvent) {
    const { pointerId, offsetX: x, offsetY: y } = event;
    if (handOf(event) === 'mouse') point({ x, y });
    if (pressed?.pointerId === pointerId && Math.hypot(x - pressed.x, y - pressed.y) > still) pressed = null;
    if (!fingers.has(pointerId)) return;
    const before = apart();
    fingers.set(pointerId, { x, y });
    if (fingers.size === 2) zoom(apart() / before);
  }

  function onUp(event: PointerEvent) {
    fingers.delete(event.pointerId);
    if (pressed?.pointerId !== event.pointerId) return;
    const { x, y } = pressed;
    pressed = null;
    if (event.type === 'pointerup') press({ x, y }, handOf(event));
  }

  const stop = new AbortController();
  const { signal } = stop;
  canvas.addEventListener('wheel', onWheel, { passive: false, signal });
  canvas.addEventListener('pointerdown', onDown, { signal });
  canvas.addEventListener('pointermove', onMove, { signal });
  canvas.addEventListener('pointerup', onUp, { signal });
  canvas.addEventListener('pointercancel', onUp, { signal });
  canvas.addEventListener('pointerleave', () => point(null), { signal });
  return () => stop.abort();
}
