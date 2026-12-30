import type { Spot } from '@/rules/galaxy';

/** With what something is done. A finger is wider, and points at nothing until it touches. */
export type Hand = 'mouse' | 'touch';

/** Every spot is from the corner of the canvas. */
type Answers = {
  /** Comes closer by a factor: 2 puts everything twice as far from the Black Hole. Without it the page goes first: the wheel, two fingers and one that goes down more than across are for it. */
  zoom?: (factor: number) => void;
  /** Where the mouse is, or that it has left. */
  point: (spot: Spot | null) => void;
  /** Pressing and letting go in the same place. */
  press: (spot: Spot, hand: Hand) => void;
  /** The mouse goes down, and says whether there is a Star there that it can pull. */
  take: (spot: Spot) => boolean;
  /** The Star that was taken goes with the mouse. */
  pull: (spot: Spot) => void;
  /** The background is dragged so many pixels. */
  turn: (across: number, down: number) => void;
  /** What was taken, pulled or dragged no longer is. */
  letGo: () => void;
};

const aLine = 16;
/** What a hand may move without meaning to, in pixels. */
const still: Record<Hand, number> = { mouse: 6, touch: 10 };

/**
 * What the hand is doing, from when it touches until it leaves. It begins as a press and, once it moves, it is one
 * other thing until the end. After two fingers, the one that is left does nothing: nobody lifts both at once. What is
 * `leaving` is for the page.
 */
type Doing = { is: 'pressing' | 'pulling' | 'turning'; pointerId: number; from: Spot; last: Spot; hasStar: boolean } | { is: 'zooming' | 'leaving' };

/** What a mouse or the fingers do on the canvas. */
export function listenToHands(canvas: HTMLCanvasElement, { zoom, point, press, take, pull, turn, letGo }: Answers): () => void {
  const fingers = new Map<number, Spot>();
  let doing: Doing | null = null;

  function apart(): number {
    const [one, other] = [...fingers.values()];
    return one && other ? Math.max(1, Math.hypot(one.x - other.x, one.y - other.y)) : 0;
  }

  const handOf = ({ pointerType }: PointerEvent): Hand => (pointerType === 'touch' ? 'touch' : 'mouse');

  function onWheel(event: WheelEvent) {
    if (!zoom) return;
    event.preventDefault();
    const pixels = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : event.deltaY * aLine;
    zoom(Math.exp(-pixels * 0.0015));
  }

  function onDown(event: PointerEvent) {
    const { pointerId, offsetX: x, offsetY: y } = event;
    if (handOf(event) === 'touch') fingers.set(pointerId, { x, y });
    else if (event.button !== 0) return;
    // So that it is still followed outside the canvas.
    canvas.setPointerCapture(pointerId);
    if (doing) {
      finish();
      doing = { is: zoom ? 'zooming' : 'leaving' };
      return;
    }
    doing = { is: 'pressing', pointerId, from: { x, y }, last: { x, y }, hasStar: handOf(event) === 'mouse' && take({ x, y }) };
  }

  function onMove(event: PointerEvent) {
    const { pointerId, offsetX: x, offsetY: y } = event;
    const hand = handOf(event);
    if (hand === 'mouse') {
      // Its button was let go where nobody could say so.
      if (doing && event.buttons === 0) finish();
      point({ x, y });
    }
    const before = apart();
    if (fingers.has(pointerId)) fingers.set(pointerId, { x, y });
    if (doing?.is === 'zooming' && fingers.size === 2) zoom?.(apart() / before);
    if (!doing || !('pointerId' in doing) || doing.pointerId !== pointerId) return;
    const { from, last, hasStar } = doing;
    if (doing.is === 'pressing') {
      if (Math.hypot(x - from.x, y - from.y) <= still[hand]) return;
      if (!zoom && hand === 'touch' && Math.abs(y - from.y) > Math.abs(x - from.x)) {
        doing = { is: 'leaving' };
        return;
      }
      doing.is = hasStar ? 'pulling' : 'turning';
      if (hasStar) pull(from);
      else {
        // It begins from here, so that nothing jumps.
        doing.last = { x, y };
        return;
      }
    }
    if (doing.is === 'pulling') return pull({ x, y });
    turn(x - last.x, y - last.y);
    doing.last = { x, y };
  }

  function finish() {
    if (doing && 'pointerId' in doing && (doing.hasStar || doing.is === 'turning')) letGo();
    doing = null;
  }

  function onUp(event: PointerEvent) {
    fingers.delete(event.pointerId);
    if (doing && !('pointerId' in doing)) {
      if (fingers.size === 0) doing = null;
      return;
    }
    if (doing?.pointerId !== event.pointerId) return;
    const { is, from } = doing;
    finish();
    if (is === 'pressing' && event.type === 'pointerup') press(from, handOf(event));
  }

  const stop = new AbortController();
  const { signal } = stop;
  // One that is listened to makes the page wait for it.
  if (zoom) canvas.addEventListener('wheel', onWheel, { passive: false, signal });
  canvas.addEventListener('pointerdown', onDown, { signal });
  canvas.addEventListener('pointermove', onMove, { signal });
  canvas.addEventListener('pointerup', onUp, { signal });
  canvas.addEventListener('pointercancel', onUp, { signal });
  canvas.addEventListener('pointerleave', () => point(null), { signal });
  return () => {
    stop.abort();
    finish();
  };
}
