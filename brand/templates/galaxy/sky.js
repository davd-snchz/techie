// The Galaxy in motion: a slanted disc of Stars that turns, answers to the pointer and lets go of nothing.
// `DATA` (Opportunities in words), `COLOURS` (day and night) and `TURN` (minutes) come from build.mjs.
const arms = 4, startTilt = 0.85;
const RAD = Math.PI / 180, PHI = (1 + Math.sqrt(5)) / 2, YEAR = 365, HOLE = 54, FIRST = 84, EDGE = 470, CAMERA = 1500, ROLL = -9 * RAD;
const THREAD = 190; // the most that a Star can be pulled away from its place
const HIT = [250, 900]; // slower than the first, a Star only pushes the others aside; from there to the second, it hits harder and harder
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const stage = document.querySelector('.stage'), canvas = stage.querySelector('canvas'), g = canvas.getContext('2d'), label = stage.querySelector('.info'), keys = document.getElementById('keys');
let amount = Infinity, mode = 'night', lines = true, paused = still, minutes = TURN;
let items = [], unit = 1, w = 0, h = 0, angle = 0, speed = 0, tilt = startTilt;
let hover = null, fixed = null, preview = 0, since = 0, held = null, view = null, pointer = null, shown = null, side = null;

const radius = (n) => FIRST + (EDGE - FIRST) * (Math.log(1 + Math.min(n, YEAR)) / Math.log(1 + YEAR));
/** The golden curve: a quarter turn each time the distance grows by φ. */
const turn = (r) => (Math.log(r / HOLE) / Math.log(PHI)) * 90;
const size = (n) => (n <= 1 ? 30 : n <= 7 ? 24 : n <= 30 ? 16 : n <= 90 ? 11 : 8);
const noise = (i) => { const x = Math.sin(i * 127.1 + 3) * 43758.5; return (x - Math.floor(x)) * 2 - 1; };

/** Puts each one on the arm with most room, and moves it along the curve if it is still too close. */
const arrange = () => {
  const spots = [];
  items = DATA.slice(0, amount).map((o) => {
    let best;
    for (let push = 0; push < 8 && !(best?.gap > 1); push++)
      for (let k = 0; k < arms; k++) {
        const arm = (o.i + k) % arms, r = radius(o.n) + push * 7, a = (arm * 360) / arms + turn(r), p = [r * Math.cos(a * RAD), r * Math.sin(a * RAD)];
        const gap = Math.min(9, ...spots.map((s) => Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) / (size(o.n) + s.size + 5)));
        if (!best || gap > best.gap + 0.01) best = { p, r, arm, gap, size: size(o.n) };
      }
    spots.push(best);
    return { o, ...best, z: noise(o.i) * 34 * (1 - best.r / 620), x: 0, y: 0, vx: 0, vy: 0 };
  });
  keys.innerHTML = items.map((s, i) => `<button type="button" data-k="${i}">${s.o.name}. ${s.o.line}</button>`).join('');
  hover = fixed = held = null; preview = 0; since = 0;
};

/** From the disc to the screen, in units from the centre. Returns also how close it is. */
const project = (x, y, z = 0) => {
  const a = angle * RAD, px = x * Math.cos(a) - y * Math.sin(a), py = x * Math.sin(a) + y * Math.cos(a);
  const sy = py * Math.cos(tilt) - z * Math.sin(tilt), depth = -py * Math.sin(tilt) - z * Math.cos(tilt);
  const s = CAMERA / (CAMERA + depth), u = px * s, v = sy * s;
  return { x: u * Math.cos(ROLL) - v * Math.sin(ROLL), y: u * Math.sin(ROLL) + v * Math.cos(ROLL), s, depth };
};
const onCurve = (arm, r) => { const a = (arm * 360) / arms + turn(r); return [r * Math.cos(a * RAD), r * Math.sin(a * RAD)]; };

// Drawing -------------------------------------------------------------
const needles = (x, y, r, { points = 4, waist = 0.17, minor = 0 } = {}) => {
  const n = minor ? points * 2 : points;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (-90 + (i * 360) / n) * RAD, b = a + Math.PI / n, far = minor && i % 2 ? r * minor : r;
    g.lineTo(x + far * Math.cos(a), y + far * Math.sin(a));
    g.lineTo(x + r * waist * Math.cos(b), y + r * waist * Math.sin(b));
  }
  g.closePath();
};
const mark = (type, x, y, r, colour, urgent) => {
  const c = COLOURS[mode];
  g.fillStyle = colour;
  if (type === 'event') { needles(x, y, r * 0.8, { points: 12, waist: 0.4 }); g.fill(); return; }
  needles(x, y, r, { waist: type === 'open' ? 0.28 : 0.17, minor: urgent ? 0.45 : 0 });
  if (type !== 'open') { g.fill(); return; }
  g.fillStyle = c.bg; g.fill(); g.strokeStyle = colour; g.lineWidth = 1.8; g.stroke();
};
/** A blade that follows the curve, thick where it starts and sharp where it ends. */
const blade = (arm, from, to, z, wide, colour) => {
  const one = [], two = [];
  for (let i = 0; i <= 50; i++) {
    const u = i / 50, r = from + (to - from) * u, p = project(...onCurve(arm, r), z * (1 - u)), q = project(...onCurve(arm, r + 2), z * (1 - u));
    const l = Math.hypot(q.x - p.x, q.y - p.y) || 1, half = ((wide * (1 - u)) / 2 + 0.7) * p.s, nx = (-(q.y - p.y) / l) * half, ny = ((q.x - p.x) / l) * half;
    one.push([p.x + nx, p.y + ny]); two.unshift([p.x - nx, p.y - ny]);
  }
  g.beginPath(); for (const p of one.concat(two)) g.lineTo(...p); g.closePath(); g.fillStyle = colour; g.fill();
};
const ring = (r, from, to, wide, colour) => {
  g.beginPath();
  for (let a = from; a <= to; a += 4) { const p = project(r * Math.cos((a - angle) * RAD), r * Math.sin((a - angle) * RAD)); g.lineTo(p.x, p.y); }
  g.strokeStyle = colour; g.lineWidth = wide; g.stroke();
};
const place = (s) => { const p = project(...s.p, s.z); return { ...p, ax: p.x, ay: p.y, x: p.x + s.x, y: p.y + s.y }; };

const draw = () => {
  const c = COLOURS[mode], ink = COLOURS.day.text, k = unit * devicePixelRatio, on = shown;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
  g.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2); g.lineJoin = 'miter';
  if (lines) for (let arm = 0; arm < arms; arm++) {
    g.beginPath(); for (let r = HOLE; r < EDGE + 10; r *= 1.02) { const p = project(...onCurve(arm, r)); g.lineTo(p.x, p.y); }
    g.strokeStyle = c.line; g.lineWidth = 1.5; g.stroke();
  }
  if (on) {
    // The rest of its dates, further along the same curve.
    let from = on.r;
    for (const [type, n] of on.o.dates.filter((d) => d[1] !== on.o.n)) {
      const to = Math.max(radius(n), from + 34), p = project(...onCurve(on.arm, to));
      blade(on.arm, from, to, from === on.r ? on.z : 0, 6, c.text);
      mark(type, p.x, p.y, 18 * p.s, c.text);
      from = to;
    }
  }
  const drawStar = (s) => {
    const p = place(s), colour = s.o.urgent ? c.urgent : c.text, pulled = Math.hypot(s.x, s.y);
    if (pulled > (s === held?.star ? 1.5 : 5)) {
      // The thread gets thinner as it stretches, and swings a little on the way back.
      const l = pulled, nx = -s.y / l, ny = s.x / l, swing = Math.max(-40, Math.min(40, (s.vx * nx + s.vy * ny) * 0.05 + (s === held?.star ? 0 : Math.sin(performance.now() / 28) * Math.min(9, Math.hypot(s.vx, s.vy) * 0.012))));
      g.beginPath(); g.moveTo(p.ax, p.ay); g.quadraticCurveTo((p.ax + p.x) / 2 + nx * swing, (p.ay + p.y) / 2 + ny * swing, p.x, p.y);
      g.strokeStyle = colour; g.lineWidth = 3.4 - 2.2 * (pulled / THREAD); g.stroke();
      needles(p.ax, p.ay, 7, { waist: 0.71 }); g.fillStyle = c.bg; g.fill(); g.lineWidth = 1.6; g.stroke();
    }
    mark(s.o.next, p.x, p.y, (s === on ? Math.max(s.size * 1.5, 26) : s.size) * p.s, colour, s.o.urgent);
  };
  const order = items.map((s) => [s, project(...s.p, s.z).depth]).sort((a, b) => b[1] - a[1]);
  const hole = () => {
    ring(HOLE * 1.62, 180, 360, 2.5, c.text);
    g.beginPath(); g.arc(0, 0, HOLE, 0, 7); g.fillStyle = ink; g.fill(); g.strokeStyle = c.text; g.lineWidth = 2.5; g.stroke();
    ring(HOLE * 1.62, 0, 180, 2.5, c.text);
  };
  for (const [s, depth] of order) if (depth > 0 && s !== held?.star) drawStar(s);
  hole();
  for (const [s, depth] of order) if (depth <= 0 && s !== held?.star) drawStar(s);
  if (held?.star) drawStar(held.star);
};

// Words ---------------------------------------------------------------
const write = () => {
  const o = shown.o, u = o.urgent ? 'u' : '';
  label.innerHTML = `<h3>${o.name}</h3><p class="${u}">${o.date ? `${o.line} · ${o.date}` : o.line}</p>${o.more ? `<p>${o.more}</p>` : ''}`;
  label.classList.remove('in'); void label.offsetWidth; label.classList.add('in');
  side = null;
};
const putLabel = () => {
  const p = place(shown), x = p.x * unit, y = p.y * unit, W = label.offsetWidth, H = label.offsetHeight, far = 34 * unit + 10, roomX = w / 2 - 8, roomY = h / 2 - 8;
  const spots = {
    right: [x + far, y - 14], left: [x - far - W, y - 14],
    down: [Math.max(-roomX, Math.min(roomX - W, x - W / 2)), y + far], up: [Math.max(-roomX, Math.min(roomX - W, x - W / 2)), y - far - H],
  };
  const reach = (HOLE + 8) * unit;
  const fits = ([a, b]) => a >= -roomX && a + W <= roomX && b >= -roomY && b + H <= roomY && !(a < reach && a + W > -reach && b < reach && b + H > -reach);
  // It changes side only when it no longer fits, so that it does not jump while the Galaxy turns.
  if (!side || !fits(spots[side])) side = (x < 0 ? ['left', 'right'] : ['right', 'left']).concat(y < 0 ? ['up', 'down'] : ['down', 'up']).find((n) => fits(spots[n])) ?? side ?? 'down';
  label.style.transform = `translate(${w / 2 + spots[side][0]}px,${h / 2 + spots[side][1]}px)`;
};

// Time ----------------------------------------------------------------
const current = () => held?.star ?? hover ?? fixed ?? items[preview % items.length];
let last = performance.now();
/** Stars that are away from their place: the hand pulls one, its thread brings back the others, and they collide. */
const move = (dt) => {
  if (still) { for (const s of items) if (s !== held?.star) s.x = s.y = s.vx = s.vy = 0; }
  if (!held && !items.some((s) => s.x || s.y || s.vx || s.vy)) return;
  const homes = items.map((s) => project(...s.p, s.z)), steps = 8, q = dt / steps;
  const reach = items.map((s, i) => (s === held?.star ? Math.max(s.size * 1.5, 26) : s.size) * homes[i].s * 0.8);
  for (let n = 0; n < steps; n++) {
    items.forEach((s, i) => {
      const mine = held?.star === s;
      if (!mine && !s.x && !s.y && !s.vx && !s.vy) return;
      let tx = 0, ty = 0;
      if (mine) {
        const dx = held.x - homes[i].x, dy = held.y - homes[i].y, d = Math.hypot(dx, dy) || 1, soft = THREAD * 0.7;
        const to = d < soft ? d : soft + (THREAD - soft) * (1 - Math.exp(-(d - soft) / (THREAD - soft)));
        tx = (dx / d) * to; ty = (dy / d) * to;
      }
      const pull = mine ? 900 : 130, drag = mine ? 55 : 8.5;
      s.vx += ((tx - s.x) * pull - s.vx * drag) * q; s.vy += ((ty - s.y) * pull - s.vy * drag) * q;
      s.x += s.vx * q; s.y += s.vy * q;
    });
    if (!still) items.forEach((a, i) => {
      if (a !== held?.star && !a.x && !a.y && !a.vx && !a.vy) return;
      items.forEach((b, j) => { if (j !== i) collide(a, b, homes[i], homes[j], reach[i] + reach[j]); });
    });
    for (const s of items) {
      // At the end of its thread, a Star keeps only the speed that does not stretch it more.
      const l = Math.hypot(s.x, s.y);
      if (l > THREAD) { const nx = s.x / l, ny = s.y / l, out = Math.max(0, s.vx * nx + s.vy * ny); s.x = nx * THREAD; s.y = ny * THREAD; s.vx -= nx * out; s.vy -= ny * out; }
    }
  }
  for (const s of items) if (s !== held?.star && Math.hypot(s.x, s.y) < 0.3 && Math.hypot(s.vx, s.vy) < 3) s.x = s.y = s.vx = s.vy = 0;
};
const collide = (a, b, ha, hb, touch) => {
  // Two places can be closer than the size of their Stars: those two only collide when nearer than at rest.
  const gap = Math.min(touch, Math.hypot(hb.x - ha.x, hb.y - ha.y) * 0.9);
  let nx = hb.x + b.x - ha.x - a.x, ny = hb.y + b.y - ha.y - a.y;
  const d = Math.hypot(nx, ny) || 0.01;
  if (d >= gap) return;
  nx /= d; ny /= d;
  // The one in the hand does not give way. Between the others, the big ones move less.
  const ma = a === held?.star ? 0 : 1 / a.size, mb = b === held?.star ? 0 : 1 / b.size, sum = ma + mb, over = gap - d;
  a.x -= (nx * over * ma) / sum; a.y -= (ny * over * ma) / sum; b.x += (nx * over * mb) / sum; b.y += (ny * over * mb) / sum;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return;
  const push = (closing * (0.2 + 2.6 * Math.max(0, Math.min(1, (closing - HIT[0]) / (HIT[1] - HIT[0]))))) / sum;
  a.vx -= nx * push * ma; a.vy -= ny * push * ma; b.vx += nx * push * mb; b.vy += ny * push * mb;
};
const frame = (now) => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  // The Galaxy turns on its own. It slows down, and never stops, while someone looks at one Star.
  const goal = still ? 0 : (6 / minutes) * (fixed || hover || held ? 0.15 : 1);
  speed += (goal - speed) * Math.min(1, dt * 3);
  if (!view) angle += speed * dt;
  // The preview is another thing: it only decides which one is spoken about when nobody has chosen.
  if (!paused && !fixed && !hover && !held && !view) { since += dt; if (since >= 5) { since = 0; preview = (preview + 1) % items.length; } }
  move(dt);
  if (pointer && !held && !view) hover = under(pointer.x, pointer.y, 24 / unit, true);
  stage.style.cursor = held ? 'grabbing' : hover ? 'grab' : '';
  const next = current(); if (next !== shown) { shown = next; write(); }
  draw(); putLabel();
  requestAnimationFrame(frame);
};

// Hands ---------------------------------------------------------------
const spot = (e) => { const b = canvas.getBoundingClientRect(); return { x: (e.clientX - b.left - w / 2) / unit, y: (e.clientY - b.top - h / 2) / unit }; };
const under = (x, y, near, calm) => {
  let best = null, least = near;
  for (const s of items) { if (calm && Math.hypot(s.vx, s.vy) > 40) continue; const p = place(s), d = Math.hypot(p.x - x, p.y - y) - s.size * 0.3; if (d < least) { least = d; best = s; } }
  return best;
};
canvas.addEventListener('pointerdown', (e) => {
  const p = spot(e), star = under(p.x, p.y, (e.pointerType === 'mouse' ? 24 : 32) / unit);
  canvas.setPointerCapture(e.pointerId);
  // A finger only turns the Galaxy and selects: pulling a Star is for the mouse.
  if (star && e.pointerType !== 'touch') held = { star, ...p, x0: p.x, y0: p.y, moved: false };
  else view = { star, x: e.clientX, y: e.clientY, moved: false };
});
canvas.addEventListener('pointermove', (e) => {
  const p = spot(e);
  if (e.pointerType === 'mouse') pointer = p;
  if (held) { held.moved ||= Math.hypot(p.x - held.x0, p.y - held.y0) * unit > 5; if (held.moved) Object.assign(held, p); }
  if (view) {
    const dx = e.clientX - view.x, dy = e.clientY - view.y;
    if (!view.moved && Math.hypot(dx, dy) < 5) return;
    view.moved = true;
    angle -= dx * 0.25; tilt = Math.max(0.35, Math.min(1.3, tilt - dy * 0.004)); view.x = e.clientX; view.y = e.clientY;
  }
});
const letGo = (e) => {
  if (held && !held.moved) fixed = fixed === held.star ? null : held.star;
  if (view && !view.moved && e.type === 'pointerup') fixed = view.star && view.star !== fixed ? view.star : null;
  if (!fixed && !held?.moved) since = 0;
  held = view = null;
};
canvas.addEventListener('pointerup', letGo);
canvas.addEventListener('pointercancel', letGo);
canvas.addEventListener('pointerleave', () => { pointer = hover = null; });
// With the keyboard, each Star is a button. Its focus does the same as the mouse over it.
keys.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { hover = items[e.target.dataset.k]; stage.classList.add('keyed'); } });
keys.addEventListener('focusout', () => { hover = null; stage.classList.remove('keyed'); });
keys.addEventListener('click', (e) => { const s = items[e.target.dataset.k]; fixed = fixed === s ? null : s; });
addEventListener('keydown', (e) => { if (e.key === 'Escape') fixed = null; });

const choose = (name, act) => document.querySelectorAll(`[data-${name}]`).forEach((b) => b.addEventListener('click', () => { document.querySelectorAll(`[data-${name}]`).forEach((x) => x.setAttribute('aria-pressed', x === b)); act(b.dataset[name]); }));
choose('n', (n) => { amount = +n || Infinity; arrange(); shown = null; });
choose('mode', (m) => { mode = m; stage.className = `stage ${m}`; });
choose('min', (m) => { minutes = +m; });
const press = (id, first, act) => { const b = document.getElementById(id); b.setAttribute('aria-pressed', first); b.addEventListener('click', () => b.setAttribute('aria-pressed', act())); };
press('lines', lines, () => (lines = !lines));
press('pause', paused, () => (paused = !paused));

const fit = () => { w = stage.clientWidth; h = stage.clientHeight; canvas.width = w * devicePixelRatio; canvas.height = h * devicePixelRatio; unit = Math.min(w / 1010, h / 760); side = null; };
new ResizeObserver(fit).observe(stage);
fit(); arrange(); requestAnimationFrame(frame);
