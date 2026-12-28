// The Timeline in motion: spikes that answer to the pointer, bend like grass and speak one at a time.
// `DATA` (Opportunities), `CALENDAR` and `SAY` (words) come from build.mjs, and the drawing from ../lib/spikes.mjs.
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, el = (id) => document.getElementById(id);
const scroll = el('scroll'), world = el('world'), svg = world.querySelector('svg'), hits = el('hits'), stem = el('stem'), panel = el('panel');
const { now: NOW, slant: SLANT, full: FULL, axis, height } = LINE;
let zoom = 30, filter = 'all', amount = 0, fixed = null, hover = null, spoken = '', items = [], width = 0, frame = 0;
const x = (d) => placeOf(d, zoom);

const list = () => { const some = DATA.filter((o) => filter === 'all' || (filter === 'applied') === (o.status === 'applied')); return amount ? some.slice(0, amount) : some; };

const arrange = () => {
  const before = Object.fromEntries(items.map((i) => [i.o.id, i]));
  width = Math.max(scroll.clientWidth, x(CALENDAR.last) + 60);
  items = plant(list(), zoom).map((i) => ({ ...i, v: 0, base: before[i.o.id]?.base ?? i.to, long: before[i.o.id]?.long ?? 0 }));
};

const current = () => items.find((i) => i.o.id === hover) ?? items.find((i) => i.o.id === fixed) ?? items[0];
const draw = () => (svg.innerHTML = meadow(items, current(), { zoom, calendar: CALENDAR }));

const speak = () => {
  const on = current(), mark = on ? on.o.id + (fixed === on.o.id ? 'f' : hover === on.o.id ? 'h' : '') : '';
  el('none').hidden = !!on; panel.hidden = !on;
  if (!on || mark === spoken) return;
  const label = on.o.id === fixed ? SAY.selected : on.o.id === hover ? SAY.pointed : SAY.first;
  // Selecting the one that already speaks changes only the label.
  if (spoken.replace(/[hf]$/, '') === on.o.id) panel.querySelector('.label').textContent = label; else panel.innerHTML = on.o.html.replace('§', label);
  spoken = mark;
  for (const b of hits.children) b.setAttribute('aria-pressed', b.dataset.id === fixed);
};
/** Spikes grow and shrink by themselves until every one is where it should be. */
let last = 0, held = null;
const step = (now) => {
  const dt = Math.min(50, now - last), e = still ? 1 : 1 - Math.exp(-dt / 45), on = current(); last = now;
  sway(dt / 1000);
  let busy = false;
  for (const i of items) {
    const long = i === on ? FULL : i.rest;
    i.long += (long - i.long) * e; i.base += (i.to - i.base) * e;
    // The tag leaves while the tip is in the hand.
    const tag = held?.id === i.o.id && grab?.moved ? 0 : 1; i.tag += (tag - i.tag) * e; if (Math.abs(tag - i.tag) < 0.02) i.tag = tag; else busy = true;
    if (Math.abs(long - i.long) + Math.abs(i.to - i.base) > 0.3 || i.bend || i.v) busy = true; else { i.long = long; i.base = i.to; }
  }
  if (held) busy = true;
  draw(); frame = busy ? requestAnimationFrame(step) : 0;
};
/** The one in the hand follows it and pushes its neighbours; when it is let go, all of them sway back softly. */
const sway = (dt) => {
  const mine = held && items.find((i) => i.o.id === held.id), goal = new Map();
  if (mine) {
    goal.set(mine, held.x - mine.base - mine.long * SLANT);
    const curve = Array.from({ length: 13 }, (_, j) => along(mine, j / 12));
    for (const way of [-1, 1]) {
      let room = 9;
      for (const i of items.filter((i) => i !== mine && i.side === mine.side && Math.sign(i.to - mine.to) === way).sort((a, b) => way * (a.to - b.to))) {
        // How far the bent spike gets into this one, at each height that both have.
        let push = 0;
        for (const [dx, up] of curve) if (up > 20 && up < i.long) push = Math.max(push, (room - way * (i.base + up * SLANT - mine.base - dx)) * Math.min(3, i.long / up));
        if (push > 0) { goal.set(i, way * push); room += 6; }
      }
    }
  }
  for (const i of items) {
    const to = goal.get(i) ?? 0;
    if (still) { i.bend = to; i.v = 0; continue; }
    if (!to && !i.bend && !i.v) continue;
    const pull = i === mine ? 900 : 150, drag = i === mine ? 55 : 15;
    for (let k = 0; k < 6; k++) { i.v += ((to - i.bend) * pull - i.v * drag) * (dt / 6); i.bend += i.v * (dt / 6); }
    if (!to && Math.abs(i.bend) < 0.3 && Math.abs(i.v) < 3) i.bend = i.v = 0;
  }
};
const move = () => { if (!frame) { last = performance.now() - 16; frame = requestAnimationFrame(step); } };
const show = () => { speak(); move(); phone(); };

/** On a phone the line runs down the left edge. */
const phone = () => {
  const on = current(); if (!on) { stem.innerHTML = ''; return; }
  if (stem.dataset.key === items.map((i) => i.o.id).join()) { for (const b of stem.querySelectorAll('button')) paint(b, b.dataset.id === on.o.id); return; }
  stem.dataset.key = items.map((i) => i.o.id).join();
  stem.innerHTML = stemRows(items.map((i) => i.o), CALENDAR, (o) => `<button type="button" data-id="${o.id}" aria-label="${o.say}"></button>`);
  for (const b of stem.querySelectorAll('button')) paint(b, b.dataset.id === on.o.id);
};
const paint = (b, on) => {
  const { o } = items.find((i) => i.o.id === b.dataset.id);
  b.setAttribute('aria-pressed', o.id === fixed);
  b.innerHTML = lying(o, on, 'hatch-stem');
};

const ahead = () => {
  const edge = scroll.scrollLeft + scroll.clientWidth, n = items.filter((i) => i.to > edge).length;
  el('more').innerHTML = `${n} ${SAY.ahead}`; el('more').style.visibility = n ? '' : 'hidden';
  el('today').style.visibility = scroll.scrollLeft > 40 ? '' : 'hidden';
};
const layout = (jump) => {
  // The day in the middle of the window stays there when the scale changes.
  const middle = (scroll.scrollLeft + scroll.clientWidth / 2 - NOW) / (jump || zoom);
  if (!list().some((o) => o.id === fixed)) fixed = null;
  hover = null; arrange();
  world.style.width = `${width}px`; world.style.height = `${height}px`; svg.setAttribute('width', width); svg.setAttribute('height', height);
  if (jump && scroll.scrollLeft > 40) scroll.scrollLeft = x(middle) - scroll.clientWidth / 2;
  hits.innerHTML = items.map((i) => `<button type="button" data-id="${i.o.id}" aria-label="${i.o.say}" style="left:${i.to - 14}px;top:${i.side < 0 ? axis - i.rest : axis}px;height:${i.rest}px"></button>`).join('');
  move();
  speak(); phone(); ahead();
};

const id = (e) => e.target.closest?.('[data-id]')?.dataset.id ?? null;
let grab = null;
/** The spike under the pointer, or the nearest one. Higher than the spikes there is only the tag of the one that speaks. */
const under = (e) => {
  const box = world.getBoundingClientRect(), px = e.clientX - box.left, dy = e.clientY - box.top - axis, side = dy < 0 ? -1 : 1, up = Math.abs(dy), on = current();
  if (on && on.side === side && up > FULL - 26 && up < FULL + 26 && px > on.base + FULL * SLANT + on.a - 21 && px < on.base + FULL * SLANT + on.b + 22) return on.o.id;
  let best = null, least = 18;
  for (const i of items) { const d = Math.abs(px - i.base - up * SLANT); if (i.side === side && up < i.long + 14 && d < least) { least = d; best = i.o.id; } }
  return best;
};
const point = (to) => { if (held || to === hover) return; hover = to; scroll.style.cursor = to ? 'pointer' : ''; speak(); move(); };
scroll.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !grab?.moved) point(under(e)); });
scroll.addEventListener('pointerleave', () => point(null));
hits.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) point(id(e)); });
hits.addEventListener('focusout', () => point(null));
scroll.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button) return;
  const i = items.find((i) => i.o.id === under(e)), box = world.getBoundingClientRect();
  // By its upper half, a spike is taken by the hand; anywhere else, the hand moves the whole line.
  if (i && Math.abs(e.clientY - box.top - axis) > i.rest * 0.4) { e.preventDefault(); point(i.o.id); const px = e.clientX - box.left; held = { id: i.o.id, off: px - i.base - tip(i).dx, x: i.base + tip(i).dx }; scroll.style.cursor = 'grabbing'; move(); }
  grab = { x: e.clientX, at: scroll.scrollLeft, moved: false };
});
addEventListener('pointermove', (e) => { if (!grab) return; const d = e.clientX - grab.x; if (held) { held.x = e.clientX - world.getBoundingClientRect().left - held.off; if (Math.abs(d) > 5) grab.moved = true; return; } if (Math.abs(d) > 5) { grab.moved = true; scroll.classList.add('drag'); } if (grab.moved) scroll.scrollLeft = grab.at - d; });
const drop = (e) => { if (held) { held = null; scroll.style.cursor = ''; if (grab?.moved) point(null); move(); } scroll.classList.remove('drag'); setTimeout(() => (grab = null)); };
addEventListener('pointerup', drop);
addEventListener('pointercancel', drop);
scroll.addEventListener('click', (e) => { if (grab?.moved) return; const i = id(e) ?? under(e); fixed = i && i !== fixed ? i : null; show(); });
stem.addEventListener('click', (e) => { const i = id(e); if (!i) return; fixed = i !== fixed ? i : null; show(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { fixed = null; show(); } });
scroll.addEventListener('scroll', ahead);
const go = (left) => scroll.scrollTo({ left, behavior: still ? 'auto' : 'smooth' });
el('today').addEventListener('click', () => go(0));
el('more').addEventListener('click', () => go(scroll.scrollLeft + scroll.clientWidth * 0.7));
const choose = (name, act) => document.querySelectorAll(`[data-${name}]`).forEach((b) => b.addEventListener('click', () => { document.querySelectorAll(`[data-${name}]`).forEach((o) => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); }); act(b.dataset[name]); }));
choose('filter', (v) => { filter = v; layout(); });
choose('amount', (v) => { amount = +v; layout(); });
choose('zoom', (v) => { const was = zoom; zoom = +v; layout(was); });
choose('mode', (v) => { document.body.className = v; show(); });
let was = 0;
new ResizeObserver(() => { if (innerWidth !== was) { was = innerWidth; layout(); } }).observe(document.body);
