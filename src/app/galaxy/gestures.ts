type Answers = {
  /** Comes closer by a factor: 2 puts everything twice as far from the Black Hole. */
  zoom: (factor: number) => void;
};

const aLine = 16;

/** What a mouse or the fingers do on the canvas. */
export function listenToHands(canvas: HTMLCanvasElement, { zoom }: Answers): () => void {
  const fingers = new Map<number, { x: number; y: number }>();

  function apart(): number {
    const [one, other] = [...fingers.values()];
    return one && other ? Math.max(1, Math.hypot(one.x - other.x, one.y - other.y)) : 0;
  }

  function onWheel(event: WheelEvent) {
    event.preventDefault();
    const pixels = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : event.deltaY * aLine;
    zoom(Math.exp(-pixels * 0.0015));
  }

  function onDown({ pointerId, pointerType, clientX: x, clientY: y }: PointerEvent) {
    if (pointerType === 'mouse') return;
    canvas.setPointerCapture(pointerId);
    fingers.set(pointerId, { x, y });
  }

  function onMove({ pointerId, clientX: x, clientY: y }: PointerEvent) {
    if (!fingers.has(pointerId)) return;
    const before = apart();
    fingers.set(pointerId, { x, y });
    if (fingers.size === 2) zoom(apart() / before);
  }

  const onUp = ({ pointerId }: PointerEvent) => void fingers.delete(pointerId);

  const stop = new AbortController();
  const { signal } = stop;
  canvas.addEventListener('wheel', onWheel, { passive: false, signal });
  canvas.addEventListener('pointerdown', onDown, { signal });
  canvas.addEventListener('pointermove', onMove, { signal });
  canvas.addEventListener('pointerup', onUp, { signal });
  canvas.addEventListener('pointercancel', onUp, { signal });
  return () => stop.abort();
}
