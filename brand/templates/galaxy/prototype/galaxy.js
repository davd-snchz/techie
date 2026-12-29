// PROTOTYPE. One engine on a 2D canvas; `V` says what each variant does. Physics taken from ../sky.js.
const $ = (id) => document.getElementById(id), query = new URLSearchParams(location.search);
const chosen = VARIANTS[query.get('variant')] ? query.get('variant') : 'C', V = VARIANTS[chosen], scene = SCENES[query.get('data')] ? query.get('data') : 'normal', RAW = SCENES[scene].list;
const RAD = Math.PI / 180, PHI = (1 + Math.sqrt(5)) / 2, THREAD = 190, HIT = [250, 900], T0 = sample.today, C = COLOURS;
const LIMIT = 200, landing = query.has('landing'), still = query.has('still') || matchMedia('(prefers-reduced-motion:reduce)').matches, phone = matchMedia('(max-width:800px)');
const stage = $('stage'), canvas = stage.querySelector('canvas'), g = canvas.getContext('2d'), snippet = $('snippet'), panel = $('panel');
let stopped = false, visible = !landing, focused = null, away = 0, level = +query.get('level') || 0, painted = 0, dirty = '';
let day = 0, amount = LIMIT, minutes = 2, lines = true, auto = !still && !V.names, paused = still, straight = query.get('thread') === 'straight';
let stars = [], passed = [], falling = [], w = 0, h = 0, unit = 1, zoom = 1, zoomTo = 1, span = V.span, spanTo = V.span, angle = 0, speed = 0, tilt = innerWidth <= 800 ? V.phoneTilt : V.tilt, cx = 0, cy = 0;
let hover = null, fixed = null, preview = 0, since = 0, held = null, view = null, pointer = null, shown = null, side = null, overHole = false;
const armOf = new Map(); // the arm of each one is remembered, so that it never jumps to another

// Data ----------------------------------------------------------------
const late = (o) => (o.status === 'applied' && !o.event) || (situation(o) === 'running' && o.event[0] < 0);
const ended = (o) => (o.event && (!o.window || o.status === 'applied') ? o.event : o.window)[1];
const now = (o) => ({ ...o, raw: o, window: o.window?.map((d) => d - day), event: o.event?.map((d) => d - day) });
/** Every date still ahead of the person, the Next Date first. */
const dates = (o) => {
  const applied = o.status === 'applied', out = [], add = (type, n, verb) => n >= 0 && out.push({ type, n, words: `${verb} ${inDays(n, 'es')}` });
  if (o.window && !(applied && o.event)) { if (o.window[0] > 0) add('open', o.window[0], 'Abre'); add('close', o.window[1], 'Cierra'); }
  if (o.event) { if (o.event[0] >= 0) add('event', o.event[0], 'Empieza'); else if (!o.window || applied) add('event', o.event[1], 'Termina'); }
  return out;
};
const size = (n) => (n <= 1 ? 30 : n <= 7 ? 24 : n <= 30 ? 16 : n <= 90 ? 11 : 8);
const bulk = () => Math.max(phone.matches ? 0.62 : 0.8, Math.min(1.5, unit * zoom ** 0.4));
const turn = (r) => (Math.log(r / HOLE) / Math.log(PHI)) * 90;
const rad = (n, push = 0) => V.radius(n, span) + push;
const flat = (arm, r) => { const a = (arm * 90 + turn(r)) * RAD; return [r * Math.cos(a), r * Math.sin(a)]; };
const noise = (id) => { let x = 7; for (const c of id) x = (x * 31 + c.charCodeAt(0)) % 9973; return ((x * 0.618) % 1) * 2 - 1; };

/** What is in the sky today. What was there and has passed falls into the Black Hole. */
const load = () => {
  sample.today = new Date(Date.parse(`${T0}T00:00Z`) + day * 864e5).toISOString().slice(0, 10);
  const all = RAW.map(now), before = new Map(stars.filter((s) => s.next).map((s) => [s.o.id, s])), old = new Map(stars.map((s) => [s.id, s])), keep = fixed?.o.id;
  passed = all.filter((o) => situation(o) === 'passed').sort((a, b) => ended(b) - ended(a));
  const total = all.filter(isAhead).length, list = all.filter(isAhead).sort((a, b) => late(a) - late(b) || nextDay(a) - nextDay(b)).slice(0, amount), here = new Set(list.map((o) => o.id));
  const gone = [...before.values()].filter((s) => !here.has(s.o.id) && passed.some((o) => o.id === s.o.id));
  away = gone.length;
  if (!still) gone.forEach((s, i) => falling.push({ s, r: rad(s.nn, s.pp), t: -i * 0.25 }));
  stars = list.flatMap((o, i) => dates(o).map((d, j) => {
    const id = `${o.id}/${d.type}`, was = old.get(id) ?? (j === 0 && before.get(o.id));
    return { id, o, ...d, i, next: j === 0, urgent: j === 0 && situation(o) === 'closing', line: j ? d.words : sentence(o, 'es'), size: size(d.n) * (j ? 0.75 : 1), z: V.tilt ? noise(o.id) * 26 : 0, nn: was ? was.nn : stars.length || !day ? (old.size ? -1 : d.n) : d.n, pp: was?.pp ?? 0, push: 0, x: 0, y: 0, vx: 0, vy: 0 };
  }));
  for (const s of stars) if (s.nn < 0) s.nn = 0; // what comes back leaves from the Black Hole
  arrange();
  fixed = stars.find((s) => s.next && s.o.id === keep) ?? null; hover = held = shown = null; preview = 0; since = 0;
  focused = null;
  // One stop for the Tab key: the arrows move inside. A screen reader finds a list of buttons, each with every date.
  $('keys').innerHTML = stars.filter((s) => s.next).map((s, i) => `<li><button type="button" tabindex="${i ? -1 : 0}" aria-pressed="${fixed?.o.id === s.o.id}" data-k="${s.id}">${s.o.es}. ${[s.line, ...dates(s.o).map((d, j) => (j ? `${d.words}, ${date(d.n, 'es')}` : date(d.n, 'es')))].join('. ')}</button></li>`).join('') + `<li><button type="button" tabindex="${list.length ? -1 : 0}" data-k="hole">Agujero negro. Lo que ya pasó: ${passed.length}</button></li>`;
  $('more').innerHTML = total > list.length ? `Se muestran las ${list.length} primeras de ${total}. <a href="#timeline">Ver todas en la Timeline</a>` : '';
  const news = away ? `${away === 1 ? 'Ha pasado 1' : `Han pasado ${away}`} desde tu última visita` : '';
  if (news) say(news);
  $('news').textContent = still ? news : '';
  talk();
};
/** Gives each one its arm, and moves a Star outwards along the curve while it touches another. */
const arrange = () => {
  const spots = [], fat = bulk() / (unit * zoom);
  const room = (s, arm, push) => { const r = rad(s.n, push), p = flat(arm, r); let least = 9; for (const q of spots) { const need = (s.size + q.size) * fat * 0.8 + 3; if (Math.abs(q.r - r) * 0.8 > need * Math.min(least, 1.2)) continue; least = Math.min(least, (Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) * (V.tilt ? 0.8 : 1)) / need); } return least; };
  for (const s of [...stars].sort((a, b) => b.next - a.next || a.i - b.i || a.n - b.n)) {
    if (!s.next && !V.all) { s.arm = armOf.get(s.o.id); continue; }
    let best;
    const known = armOf.get(s.o.id), arms = V.arm ? [known ?? V.arm(s.o, s.i)] : known !== undefined ? [known] : [0, 1, 2, 3].map((k) => (k + s.i) % 4);
    for (let push = 0; push <= 56 && !(best?.gap > 1); push += 7) for (const arm of arms) { const gap = room(s, arm, push); if (!best || gap > best.gap + 0.01) best = { arm, push, gap }; }
    Object.assign(s, { arm: best.arm, push: best.push });
    if (known === undefined) armOf.set(s.o.id, best.arm);
    spots.push({ p: flat(s.arm, rad(s.n, s.push)), r: rad(s.n, s.push), size: s.size });
  }
};
const atRest = (s) => s.next || V.all;
const seen = (s) => atRest(s) || (fixed ?? held?.star ?? hover)?.o.id === s.o.id;
const out = (s) => V.span && rad(s.nn) > EDGE * 1.9;

// Space ---------------------------------------------------------------
const project = (x, y, z = 0) => {
  const a = angle * RAD, px = x * Math.cos(a) - y * Math.sin(a), py = x * Math.sin(a) + y * Math.cos(a), k = unit * zoom, roll = V.roll * RAD;
  const sy = py * Math.cos(tilt) - z * Math.sin(tilt), depth = -py * Math.sin(tilt) - z * Math.cos(tilt), s = 1500 / Math.max(300, 1500 + depth), u = px * s * k, v = sy * s * k;
  return { x: u * Math.cos(roll) - v * Math.sin(roll), y: u * Math.sin(roll) + v * Math.cos(roll), s, depth };
};
const home = (s) => project(...flat(s.arm, rad(s.nn, s.pp)), s.z);
const place = (s) => { const p = home(s); return { ...p, ax: p.x, ay: p.y, x: p.x + s.x, y: p.y + s.y }; };

// Drawing -------------------------------------------------------------
const needles = (x, y, r, { points = 4, waist = 0.17, minor = 0 } = {}) => {
  const n = minor ? points * 2 : points; g.beginPath();
  for (let i = 0; i < n; i++) { const a = (-90 + (i * 360) / n) * RAD, b = a + Math.PI / n, far = minor && i % 2 ? r * minor : r; g.lineTo(x + far * Math.cos(a), y + far * Math.sin(a)); g.lineTo(x + r * waist * Math.cos(b), y + r * waist * Math.sin(b)); }
  g.closePath();
};
const mark = (type, x, y, r, colour, urgent) => {
  g.fillStyle = colour;
  if (type === 'event') { needles(x, y, r * 0.8, { points: 12, waist: 0.4 }); g.fill(); return; }
  needles(x, y, r, { waist: type === 'open' ? 0.28 : 0.17, minor: urgent ? 0.45 : 0 });
  if (type !== 'open') { g.fill(); return; }
  g.fillStyle = C.bg; g.fill(); g.strokeStyle = colour; g.lineWidth = 1.6; g.stroke();
};
/** A blade along the curve, thick where it starts and sharp where it ends. */
const blade = (arm, from, to, wide, colour) => {
  const one = [], two = [];
  for (let i = 0; i <= 60; i++) { const u = i / 60, r = from + (to - from) * u, p = project(...flat(arm, r)), q = project(...flat(arm, r + 2)), l = Math.hypot(q.x - p.x, q.y - p.y) || 1, half = (wide * (1 - u)) / 2 + 0.7; one.push([p.x - ((q.y - p.y) / l) * half, p.y + ((q.x - p.x) / l) * half]); two.unshift([p.x + ((q.y - p.y) / l) * half, p.y - ((q.x - p.x) / l) * half]); }
  g.beginPath(); for (const p of one.concat(two)) g.lineTo(...p); g.closePath(); g.fillStyle = colour; g.fill();
};
/** The thread between two dates: along the curve, however much it winds, or straight, a little bent to pass by the Black Hole. */
const thread = (a, b, colour, wide) => {
  g.strokeStyle = colour; g.lineWidth = wide; g.beginPath();
  if (straight) {
    const p = place(a), q = place(b), mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, d = Math.hypot(mx, my) || 1, away = Math.max(0, HOLE * 2.6 * unit * zoom - d) * 1.4;
    g.moveTo(p.x, p.y); g.quadraticCurveTo(mx + (mx / d) * away, my + (my / d) * away, q.x, q.y);
  } else { const from = rad(a.nn, a.pp), to = rad(b.nn, b.pp); for (let i = 0; i <= 60; i++) { const p = project(...flat(a.arm, from + ((to - from) * i) / 60)); g.lineTo(p.x, p.y); } }
  g.stroke();
};
const ring = (r, from, to, wide, colour) => { g.beginPath(); for (let a = from; a <= to; a += 4) { const p = project(r * Math.cos((a - angle) * RAD), r * Math.sin((a - angle) * RAD)); g.lineTo(p.x, p.y); } g.strokeStyle = colour; g.lineWidth = wide; g.stroke(); };
let taken = [];
const written = (text, x, y, font, colour) => { g.font = font; const W = g.measureText(text).width / 2 + 4; if (V.names && taken.some((q) => x - W < q[2] && x + W > q[0] && y - 14 < q[3] && y + 5 > q[1])) return; g.font = font; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = C.bg; g.strokeText(text, x, y); g.fillStyle = colour; g.fillText(text, x, y); };

let sides = new Map(), gulp = 0;
const draw = () => {
  const k = sharp(), b = bulk(); painted++;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(k, 0, 0, k, (w / 2 + cx) * k, (h / 2 + cy) * k); g.lineJoin = 'miter';
  const reach = V.span ? EDGE * 1.9 : EDGE + 10;
  if (lines) for (let arm = 0; arm < 4; arm++) { g.beginPath(); for (let r = HOLE; r < reach; r *= 1.02) { const p = project(...flat(arm, r)); g.lineTo(p.x, p.y); } g.strokeStyle = C.line; g.lineWidth = 1.2; g.stroke(); }
  const scale0 = () => {
  for (const n of V.marks) {
    const r = rad(n); if (V.span && (r > EDGE || r < FIRST + 45)) continue;
    if (V.rings) ring(r, 0, 360, 1, C.line);
    const a = (-62 - angle) * RAD, p = project(r * Math.cos(a), r * Math.sin(a));
    written(n === 1 ? 'mañana' : n === 365 ? '1 año' : `${n} días`, p.x, p.y + 4, '12px "Geist Mono"', C.muted);
  }
  if (V.groups) GROUPS.forEach(([name], arm) => { const p = project(...flat(arm, EDGE * 0.97)); written(name, p.x, p.y, '700 13px Archivo', C.muted); });
  };
  if (!V.names) scale0();
  const one = fixed ?? held?.star ?? hover, on = one?.o.id;
  // At rest, thin threads if every date is a Star; the chosen one gets its blade and a heavier thread.
  const mates = (id) => stars.filter((s) => s.o.id === id);
  if (V.all) for (const s of stars) if (s.next && s.o.id !== on) { const all = mates(s.o.id); g.globalAlpha = fixed ? 0.25 : 0.8; for (let i = 1; i < all.length; i++) thread(all[i - 1], all[i], C.muted, 1); g.globalAlpha = 1; }
  if (on) {
    const all = mates(on), o = one.o, close = all.find((s) => s.type === 'close');
    if (close && !straight && o.window[0] <= 0) blade(close.arm, HOLE, rad(close.nn, close.pp), 9, close.urgent ? C.urgent : C.text);
    for (let i = 1; i < all.length; i++) thread(all[i - 1], all[i], C.text, 1.8);
  }
  const drawStar = (s) => {
    const p = place(s), colour = s.urgent ? C.urgent : C.text, pulled = Math.hypot(s.x, s.y), mine = s.o.id === on || s === shown;
    g.globalAlpha = fixed && !mine && s !== hover ? (s.urgent ? 0.7 : 0.4) : 1; // still 3:1 against the night
    if (pulled > (s === held?.star ? 1.5 : 5)) {
      const nx = -s.y / pulled, ny = s.x / pulled, swing = Math.max(-40, Math.min(40, (s.vx * nx + s.vy * ny) * 0.05));
      g.beginPath(); g.moveTo(p.ax, p.ay); g.quadraticCurveTo((p.ax + p.x) / 2 + nx * swing, (p.ay + p.y) / 2 + ny * swing, p.x, p.y); g.strokeStyle = colour; g.lineWidth = 3.4 - 2.2 * (pulled / THREAD); g.stroke();
      needles(p.ax, p.ay, 7, { waist: 0.71 }); g.fillStyle = C.bg; g.fill(); g.lineWidth = 1.6; g.stroke();
    }
    mark(s.type, p.x, p.y, (s === shown ? Math.max(s.size * 1.4, 26) : s.size) * p.s * b, colour, s.urgent);
    g.globalAlpha = 1;
    if (s === focused) { g.beginPath(); g.arc(p.x, p.y, Math.max(18, s.size * 1.4 * p.s * b + 5), 0, 7); g.strokeStyle = C.text; g.lineWidth = 3; g.stroke(); }
  };
  const order = stars.filter((s) => seen(s) && !out(s)).map((s) => [s, home(s).depth]).sort((a, z) => z[1] - a[1]);
  const R = HOLE * unit * zoom * (1 + gulp * 0.12);
  for (const [s, depth] of order) if (depth > 0 && s !== held?.star) drawStar(s);
  ring(HOLE * 1.62, 180, 360, overHole ? 4 : 2.2, C.text);
  g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = C.bg; g.fill(); g.strokeStyle = C.text; g.lineWidth = overHole ? 4 : 2.2; g.stroke();
  ring(HOLE * 1.62, 0, 180, overHole ? 4 : 2.2, C.text);
  for (const [s, depth] of order) if (depth <= 0 && s !== held?.star) drawStar(s);
  if (held?.star) drawStar(held.star);
  // The swallow: it follows its curve inwards, stretched towards the centre, slow and then taken.
  for (const f of falling) {
    const t = Math.max(0, Math.min(1, f.t)), u = t ** 2.6, r = f.r + (6 - f.r) * u, p = project(...flat(f.s.arm, Math.max(r, 6)), f.s.z * (1 - u)), ahead = Math.atan2(-p.y, -p.x), long = 1 + 2.6 * Math.sin(Math.PI * Math.min(1, u * 1.1)) , thin = 1 - 0.75 * u;
    g.save(); g.translate(p.x, p.y); g.rotate(ahead); g.scale(long * thin, thin * (1 - 0.4 * u)); g.rotate(-ahead); mark(f.s.type, 0, 0, f.s.size * b, f.s.urgent ? C.urgent : C.text, f.s.urgent); g.restore();
  }
  if (V.names) { names(order.map(([s]) => s)); scale0(); }
};
/** The names of the next ones, wherever they fit. */
const names = (visible) => {
  const boxes = taken = [[-HOLE * unit * zoom, -HOLE * unit * zoom, HOLE * unit * zoom, HOLE * unit * zoom]], hit = (a) => a[0] < -w / 2 - cx || a[2] > w / 2 - cx || a[1] < -h / 2 - cy + 60 || a[3] > h / 2 - cy - 10 || boxes.some((q) => a[0] < q[2] && a[2] > q[0] && a[1] < q[3] && a[3] > q[1]);
  for (const s of visible) { const p = place(s), r = s.size * bulk() * 0.5; boxes.push([p.x - r, p.y - r, p.x + r, p.y + r]); }
  g.textAlign = 'left';
  for (const s of visible.filter((s) => s.next && s !== shown).sort((a, b) => a.i - b.i).slice(0, V.names)) {
    const p = place(s), far = s.size * bulk() * 0.8 + 6, name = s.o.es.length > 30 ? `${s.o.es.slice(0, 28).trim()}…` : s.o.es; g.font = '700 14px Archivo';
    const W = Math.max(g.measureText(name).width, s.line.length * 7.3), all = { right: [p.x + far, p.y - 14], left: [p.x - far - W, p.y - 14], down: [p.x - W / 2, p.y + far], up: [p.x - W / 2, p.y - far - 32] }, box = ([x, y]) => [x, y, x + W, y + 32];
    const last = sides.get(s.id), order = [last, 'right', 'left', 'down', 'up'].filter(Boolean), inside = (a) => a[0] > -w / 2 - cx && a[2] < w / 2 - cx, clear = (a) => a[2] < -HOLE * unit * zoom || a[0] > HOLE * unit * zoom || a[3] < -HOLE * unit * zoom || a[1] > HOLE * unit * zoom;
    let pick = order.find((n) => !hit(box(all[n])));
    // The one that speaks first always has its name, even over another Star.
    if (!pick && s.i === 0) { pick = order.find((n) => inside(box(all[n])) && clear(box(all[n]))) ?? 'down'; const b = box(all[pick]); g.fillStyle = C.bg; g.fillRect(b[0] - 4, b[1] - 1, W + 8, 34); }
    if (!pick) { sides.delete(s.id); continue; }
    sides.set(s.id, pick); const [x, y] = all[pick]; boxes.push(box(all[pick]));
    g.globalAlpha = fixed ? 0.5 : 1; g.fillStyle = C.text; g.fillText(name, x, y + 13); g.globalAlpha = fixed && !s.urgent ? 0.8 : 1; g.font = '12px "Geist Mono"'; g.fillStyle = s.urgent ? C.urgent : C.muted; g.fillText(s.line, x, y + 28); g.globalAlpha = 1;
  }
};

// Words ---------------------------------------------------------------
const on = (n) => date(n, 'es');
const write = () => {
  if (overHole) snippet.innerHTML = `<h3>Lo que ya pasó</h3><p>${passed.length} ${passed.length === 1 ? 'oportunidad' : 'oportunidades'}</p>`;
  else if (!shown || shown === fixed) snippet.innerHTML = '';
  else snippet.innerHTML = `<h3>${shown.o.es}</h3><p class="${shown.urgent ? 'u' : ''}">${shown.line}${/23:59/.test(shown.line) ? '' : ` · ${on(shown.n)}`}</p>`;
  snippet.classList.remove('in'); void snippet.offsetWidth; snippet.classList.add('in'); side = null;
};
const putSnippet = () => {
  if (!snippet.innerHTML) return;
  const p = overHole ? { x: 0, y: 0 } : place(shown), W = snippet.offsetWidth, H = snippet.offsetHeight, far = overHole ? HOLE * unit * zoom + 8 : 26 * bulk() + 6, X0 = -w / 2 - cx + 8, X1 = w / 2 - cx - 8, Y0 = -h / 2 - cy + 8, Y1 = h / 2 - cy - 8, mid = Math.max(X0, Math.min(X1 - W, p.x - W / 2));
  const spots = { right: [p.x + far, p.y - 14], left: [p.x - far - W, p.y - 14], down: [mid, p.y + far], up: [mid, p.y - far - H] }, reach = HOLE * unit * zoom + 6;
  const fits = ([a, b]) => a >= X0 && a + W <= X1 && b >= Y0 && b + H <= Y1 && (overHole || !(a < reach && a + W > -reach && b < reach && b + H > -reach));
  if (!side || !fits(spots[side])) side = (p.x < 0 ? ['left', 'right'] : ['right', 'left']).concat(p.y < 0 ? ['up', 'down'] : ['down', 'up']).find((n) => fits(spots[n])) ?? side ?? 'down';
  snippet.style.transform = `translate(${w / 2 + cx + spots[side][0]}px,${h / 2 + cy + spots[side][1]}px)`;
};
const count = (o) => { const line = sentence(o, 'es').replace('Solicitada. ', ''), m = line.match(/^(.*?)(\d+) (días?.*)$/); return m ? `<div class="count xl ${situation(o) === 'closing' ? 'u' : ''}">${m[1]}<b>${m[2]}</b>${m[3]}</div>` : `<div class="count xl word ${situation(o) === 'closing' ? 'u' : ''}"><b style="font-size:48px">${line.replace(', 23:59', '')}</b></div>`; };
const btn = (label, attrs, cls = '') => `<button type="button" class="btn ${cls}" ${attrs}>${label}</button>`;
const talk = () => {
  panel.hidden = !fixed;
  if (fixed) { const o = fixed.o; panel.innerHTML = `${count(o)}<h2 class="h2"><button type="button" class="title" data-open="${o.id}">${o.es}</button></h2><div class="dates mono">${dates(o).map((d, i) => `<span class="${i ? 'm' : ''}">${d.words} · ${on(d.n)}</span>`).join('')}</div>${o.meta}<div class="row" style="gap:6px">${btn('Ver ficha', `data-open="${o.id}"`, 'main')}${btn(o.status === 'applied' ? '✓ Solicitada' : 'La he solicitado', `data-apply="${o.id}"`)}</div>`; }
  $('preview').hidden = !!fixed || !auto;
};
const showSheet = (html) => { $('sheet').firstElementChild.innerHTML = html; if (!$('sheet').open) $('sheet').showModal(); };
const openHole = () => ($('news').textContent = '', showSheet)(`<h2 class="h2">Lo que ya pasó</h2>${passed.length ? `<ul class="list">${passed.map((o) => `<li><div><b>${o.es}</b><br><span class="mono m">${sentence(o, 'es')}</span></div>${o.event && o.event[1] >= 0 ? btn('La solicité', `data-apply="${o.id}"`) : ''}</li>`).join('')}</ul>` : '<p>Todavía no ha pasado nada.</p>'}`);
document.addEventListener('click', (e) => {
  const open = e.target.closest('[data-open]')?.dataset.open, apply = e.target.closest('[data-apply]')?.dataset.apply;
  if (open) { const o = now(RAW.find((o) => o.id === open)); showSheet(`<h2 class="h2">${o.es}</h2><p><b>${sentence(o, 'es')}</b></p>${o.meta}<p class="m">Ficha provisional: su diseño no se decide aquí.</p>`); }
  if (apply) { const o = RAW.find((o) => o.id === apply); o.status = o.status === 'applied' ? 'pending' : 'applied'; $('sheet').close(); load(); }
});

// Time ----------------------------------------------------------------
const firsts = () => stars.filter((s) => s.next && !out(s));
const current = () => held?.star ?? hover ?? fixed ?? (auto && !overHole ? firsts()[preview % (firsts().length || 1)] : null) ?? null;
const move = (dt) => {
  if (still) for (const s of stars) if (s !== held?.star) s.x = s.y = s.vx = s.vy = 0;
  const live = stars.filter((s) => seen(s) && !out(s));
  if (!held && !live.some((s) => s.x || s.y || s.vx || s.vy)) return;
  const homes = live.map(home), q = dt / 8, reach = live.map((s, i) => s.size * bulk() * homes[i].s * 0.8);
  for (let n = 0; n < 8; n++) {
    live.forEach((s, i) => {
      const mine = held?.star === s; if (!mine && !s.x && !s.y && !s.vx && !s.vy) return;
      let tx = 0, ty = 0;
      if (mine) { const dx = held.x - homes[i].x, dy = held.y - homes[i].y, d = Math.hypot(dx, dy) || 1, soft = THREAD * 0.7, to = d < soft ? d : soft + (THREAD - soft) * (1 - Math.exp(-(d - soft) / (THREAD - soft))); tx = (dx / d) * to; ty = (dy / d) * to; }
      const pull = mine ? 900 : 130, drag = mine ? 55 : 16.5;
      s.vx += ((tx - s.x) * pull - s.vx * drag) * q; s.vy += ((ty - s.y) * pull - s.vy * drag) * q; s.x += s.vx * q; s.y += s.vy * q;
    });
    if (!still && level < 3) live.forEach((a, i) => { if (a !== held?.star && !a.x && !a.y && !a.vx && !a.vy) return; live.forEach((b, j) => { if (j !== i) collide(a, b, homes[i], homes[j], reach[i] + reach[j]); }); });
    for (const s of live) { const l = Math.hypot(s.x, s.y); if (l > THREAD) { const nx = s.x / l, ny = s.y / l, o = Math.max(0, s.vx * nx + s.vy * ny); s.x = nx * THREAD; s.y = ny * THREAD; s.vx -= nx * o; s.vy -= ny * o; } }
  }
  for (const s of live) if (s !== held?.star && Math.hypot(s.x, s.y) < 0.3 && Math.hypot(s.vx, s.vy) < 3) s.x = s.y = s.vx = s.vy = 0;
};
const collide = (a, b, ha, hb, touch) => {
  const gap = Math.min(touch, Math.hypot(hb.x - ha.x, hb.y - ha.y) * 0.9); let nx = hb.x + b.x - ha.x - a.x, ny = hb.y + b.y - ha.y - a.y; const d = Math.hypot(nx, ny) || 0.01;
  if (d >= gap) return; nx /= d; ny /= d;
  const ma = a === held?.star ? 0 : 1 / a.size, mb = b === held?.star ? 0 : 1 / b.size, sum = ma + mb, over = gap - d;
  a.x -= (nx * over * ma) / sum; a.y -= (ny * over * ma) / sum; b.x += (nx * over * mb) / sum; b.y += (ny * over * mb) / sum;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (closing <= 0) return;
  const push = (closing * (0.2 + 2.2 * Math.max(0, Math.min(1, (closing - HIT[0]) / (HIT[1] - HIT[0]))))) / sum;
  a.vx -= nx * push * ma; a.vy -= ny * push * ma; b.vx += nx * push * mb; b.vy += ny * push * mb;
};
let last = performance.now(), cost = 0, tick = 0;
// Quality --------------------------------------------------------------
// What is dropped, in order, when the device cannot keep up. It never comes back on its own, so that it does not flicker.
const LEVELS = ['todo', 'nitidez ×2', 'nitidez ×1,5', 'sin choques', 'sin giro'];
const sharp = () => Math.min(devicePixelRatio, level >= 2 ? 1.5 : level >= 1 ? 2 : 9);
let gaps = [], seenAt = 0, from = 0, calm = 0;
const govern = (t) => {
  const gap = t - seenAt; seenAt = t; calm = calm || t + 1500;
  if (gap > 0 && gap < 400) gaps.push(gap);
  if (gaps.length < 60 && gaps.reduce((a, b) => a + b, 0) < 1500) return;
  const sorted = [...gaps].sort((a, b) => a - b), mid = sorted[sorted.length >> 1], fps = 1000 / mid; gaps = [];
  if (t > calm && !query.has('level') && level < 4 && fps < (level === 3 ? 28 : 50)) { level++; calm = t + 1500; fit(); }
  $('state').textContent = `${Math.round(fps)} img/s · peor ${Math.round(sorted.at(-1))} ms · ${Math.round((painted * 1000) / (t - from))} dibujos/s · ${cost.toFixed(1)} ms · ×${sharp().toFixed(1)} · ${LEVELS[level]} · ${firsts().length} estrellas`; painted = 0; from = t;
};
const frame = (t) => {
  const dt = Math.min(0.05, (t - last) / 1000), begin = performance.now(), ease = still ? 1 : 1 - Math.exp(-dt * 6); last = t;
  speed += ((still || stopped || level >= 4 ? 0 : (6 / minutes) * (fixed || hover || held || overHole ? 0.15 : 1)) - speed) * Math.min(1, dt * 3);
  if (Math.abs(speed) < 0.01 && (still || stopped || level >= 4)) speed = 0;
  if (!view) angle += speed * dt;
  zoom += (zoomTo - zoom) * ease; if (Math.abs(zoomTo - zoom) < 0.001) zoom = zoomTo;
  if (V.span && Math.abs(Math.log(spanTo / span)) > 0.002) { span *= (spanTo / span) ** ease; arrange(); }
  for (const s of stars) { s.nn += (s.n - s.nn) * ease; s.pp += (s.push - s.pp) * ease; }
  // The disc makes room for the panel.
  const wide = !phone.matches, tx = fixed && wide ? Math.min(180, w * 0.13) : 0, ty = fixed && !wide ? -panel.offsetHeight / 2 : 0; cx += (tx - cx) * ease; cy += (ty - cy) * ease;
  for (const f of falling) f.t += dt / (SWALLOW / 1000);
  if (falling.some((f) => f.t >= 1)) { falling = falling.filter((f) => f.t < 1); gulp = 1; } gulp *= Math.exp(-dt * 7);
  if (auto && !paused && !fixed && !hover && !held && !view && !overHole) { since += dt; if (since >= 5) { since = 0; preview++; } }
  move(dt);
  if (pointer && !held && !view) { hover = under(pointer.x, pointer.y, 24, true); const o = !hover && inHole(pointer); if (o !== overHole) { overHole = o; shown = undefined; } }
  stage.style.cursor = held ? 'grabbing' : hover || overHole ? 'pointer' : 'default';
  const next = current(); if (next !== shown) { shown = next; write(); }
  // Nothing is drawn again while nothing changes.
  const sign = [angle, zoom, span, tilt, cx.toFixed(1), cy.toFixed(1), w, h, level, lines, straight, shown?.id, fixed?.id, focused?.id, overHole, day, amount, falling.length && t, gulp > 0.01 && t, held && t, stars.reduce((n, s) => n + Math.abs(s.x) + Math.abs(s.y) + s.nn + s.pp, 0).toFixed(2), document.fonts.status].join();
  if (sign !== dirty) { dirty = sign; draw(); putSnippet(); }
  govern(t);
  cost += (performance.now() - begin - cost) * 0.05;
  if (visible) requestAnimationFrame(frame);
};
/** How many pairs of Stars overlap on the screen now. */
const touching = () => { const l = stars.filter((s) => atRest(s) && !out(s)).map((s) => [home(s), s.size * bulk() * 0.5]); let n = 0; l.forEach(([p, a], i) => l.slice(i + 1).forEach(([q, b]) => { if (Math.hypot(p.x - q.x, p.y - q.y) < a + b) n++; })); return n; };

// Hands ---------------------------------------------------------------
const spot = (e) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left - w / 2 - cx, y: e.clientY - b.top - h / 2 - cy }; };
const inHole = (p) => Math.hypot(p.x, p.y) < Math.max(24, HOLE * unit * zoom);
const under = (x, y, near, calm) => { let best = null, least = near; for (const s of stars) { if (!seen(s) || out(s) || (calm && Math.hypot(s.vx, s.vy) > 40)) continue; const p = place(s), d = Math.hypot(p.x - x, p.y - y) - s.size * bulk() * 0.3; if (d < least) { least = d; best = s; } } return best; };
const scale = (by) => { back = null; if (V.span) spanTo = Math.max(6, Math.min(420, spanTo / by ** 1.6)); else { zoomTo = Math.max(1, Math.min(4, zoomTo * by)); } spans(); clearTimeout(scale.t); scale.t = setTimeout(arrange, 350); };
const spans = () => document.querySelectorAll('[data-span]').forEach((b) => b.classList.toggle('on', Math.abs(Math.log(b.dataset.span / spanTo)) < 0.3));
// Selecting moves away just enough for all its dates to fit; letting go comes back, unless the person has changed the zoom meanwhile.
let back = null;
const frameIt = () => {
  if (!V.span) return;
  if (back) { spanTo = back; back = null; }
  if (fixed) { const need = Math.max(...stars.filter((s) => s.o.id === fixed.o.id).map((s) => s.n)) * (phone.matches ? 1.9 : 1.08); if (need > spanTo) { back = spanTo; spanTo = Math.min(phone.matches ? 700 : 420, need); } }
  spans();
};
const select = (s) => { fixed = s && (fixed?.o.id === s.o.id ? null : stars.find((x) => x.next && x.o.id === s.o.id)); if (!fixed) { preview = 0; since = 0; } shown = undefined; frameIt(); talk(); keys.querySelectorAll('[data-k]').forEach((b) => b.dataset.k !== 'hole' && b.setAttribute('aria-pressed', !!fixed && b.dataset.k === fixed.id)); say(fixed ? `${fixed.o.es}, seleccionada. Sus fechas y botones están a continuación.` : ''); };
const fingers = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  const p = spot(e), star = under(p.x, p.y, e.pointerType === 'mouse' ? 24 : 30); canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (view) view.moved = true; return; }
  if (star && e.pointerType !== 'touch' && !still) held = { star, ...p, x0: p.x, y0: p.y, moved: false };
  else view = { star, hole: !star && inHole(p), x: e.clientX, y: e.clientY, moved: false };
});
canvas.addEventListener('pointermove', (e) => {
  const p = spot(e); if (e.pointerType === 'mouse') pointer = p;
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e);
  if (fingers.size === 2 && !landing) { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) scale(d / pinch); pinch = d; return; }
  if (held) { held.moved ||= Math.hypot(p.x - held.x0, p.y - held.y0) > 5; if (held.moved) Object.assign(held, p); }
  if (view) {
    const dx = e.clientX - view.x, dy = e.clientY - view.y; if (!view.moved && Math.hypot(dx, dy) < 5) return;
    view.moved = true; view.x = e.clientX; view.y = e.clientY;
    if (V.tilt) { angle -= dx * 0.25; if (!landing) tilt = Math.max(0.2, Math.min(1.3, tilt - dy * 0.004)); }
    else { const a = Math.atan2(p.y - dy, p.x - dx), b = Math.atan2(p.y, p.x); angle += ((((b - a) / RAD + 540) % 360) - 180); } // from above, it turns like a wheel
  }
});
const letGo = (e) => {
  fingers.delete(e.pointerId); pinch = 0;
  if (held && !held.moved) { const s = held.star; held = null; select(s); }
  if (view && !view.moved && e.type === 'pointerup') { if (view.hole) openHole(); else select(view.star); }
  held = view = null;
};
canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo);
canvas.addEventListener('pointerleave', () => { pointer = hover = null; if (overHole) { overHole = false; shown = undefined; } });
if (!landing) canvas.addEventListener('wheel', (e) => { e.preventDefault(); scale(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
const keys = $('keys');
const rove = (b) => keys.querySelectorAll('button').forEach((x) => { x.tabIndex = x === b ? 0 : -1; });
keys.addEventListener('keydown', (e) => {
  const all = [...keys.querySelectorAll('button')], at = all.indexOf(e.target), to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
  if (to === undefined || e.ctrlKey || e.altKey || e.metaKey) return;
  e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, to))].focus();
});
/** Moves away until the focused Star is inside the screen. */
const reveal = (s) => {
  const inside = (n) => { const p = project(...flat(s.arm, V.radius(s.n, n) + s.push), s.z); return !(V.radius(s.n, n) > EDGE * 1.9) && Math.abs(p.x) < w / 2 - 40 && Math.abs(p.y) < h / 2 - 70; };
  let need = back ?? spanTo; while (!inside(need) && need < 700) need *= 1.08;
  if (need > spanTo * 1.001) { back ??= spanTo; spanTo = need; } else if (back && need < spanTo) spanTo = need;
  spans();
};
const say = (text) => { $('say').textContent = ''; setTimeout(() => { $('say').textContent = text; }, 60); };
keys.addEventListener('focusin', (e) => { const id = e.target.dataset.k; stage.classList.add('keyed'); overHole = id === 'hole'; pointer = null; hover = focused = stars.find((s) => s.id === id) ?? null; shown = undefined; rove(e.target); if (focused) reveal(focused); });
keys.addEventListener('focusout', () => { hover = focused = null; if (!fixed && back) { spanTo = back; back = null; spans(); } overHole = false; shown = undefined; stage.classList.remove('keyed'); });
keys.addEventListener('click', (e) => { const id = e.target.dataset.k; if (id === 'hole') openHole(); else if (id) select(stars.find((s) => s.id === id)); });

// Controls ------------------------------------------------------------
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => scale(+b.dataset.zoom)));
document.querySelectorAll('[data-span]').forEach((b) => b.addEventListener('click', () => { back = null; spanTo = +b.dataset.span; spans(); }));
$('spans').hidden = !V.span; spans();
$('centre').addEventListener('click', () => { zoomTo = 1; tilt = phone.matches ? V.phoneTilt : V.tilt; if (V.span) spanTo = V.span; spans(); setTimeout(arrange, 350); });
$('options').addEventListener('click', () => $('choices').showModal());
const choose = (name, act) => document.querySelectorAll(`[data-${name}]`).forEach((b) => b.addEventListener('click', () => { document.querySelectorAll(`[data-${name}]`).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); act(+b.dataset[name]); }));
choose('amount', (n) => { amount = n || LIMIT; stars = []; load(); }); choose('minutes', (n) => { minutes = n; });
const flip = (id, act) => $(id).addEventListener('click', () => { const v = act(); $(id).classList.toggle('on', v); $(id).setAttribute('aria-checked', v); });
flip('lines', () => (lines = !lines)); flip('auto', () => { auto = !auto; talk(); return auto; });
$('pause').addEventListener('click', () => { paused = !paused; $('pause').textContent = paused ? 'Seguir' : 'Pausar'; }); if (paused) $('pause').textContent = 'Seguir';
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { const n = firsts().length || 1; preview = (preview + +b.dataset.go + n) % n; since = 0; }));
$('stop').addEventListener('click', () => { stopped = !stopped; const name = stopped ? 'Volver a girar' : 'Parar el giro'; $('stop').setAttribute('aria-label', name); $('stop').title = name; $('stop').querySelector('svg').outerHTML = ICONS[+stopped]; });
$('stop').hidden = still;
const visit = (name, value) => { value === null ? query.delete(name) : query.set(name, value); location.search = query; };
$('calm').addEventListener('click', () => visit('still', query.has('still') ? null : '1')); $('calm').textContent = `Movimiento: ${still ? 'reducido' : 'normal'}`;
$('page').addEventListener('click', () => visit('landing', landing ? null : '1')); $('page').textContent = landing ? 'Ver la app' : 'Ver la landing';
const cycle = (step) => { const all = Object.keys(VARIANTS); visit('variant', all[(all.indexOf(chosen) + step + all.length) % all.length]); };
const bar = $('switcher'); 
bar.querySelector('select').innerHTML = Object.entries(SCENES).map(([id, s]) => `<option value="${id}" ${id === scene ? 'selected' : ''}>${s.label}</option>`).join('');
bar.querySelector('select').addEventListener('change', (e) => visit('data', e.target.value));
bar.addEventListener('click', (e) => { if (e.target.dataset?.step) cycle(+e.target.dataset.step); });
$('day').addEventListener('click', () => { day++; load(); });
const named = () => { $('thread').textContent = `Hilo: ${straight ? 'recto' : 'curva'}`; }; named();
$('thread').addEventListener('click', () => { straight = !straight; query.set('thread', straight ? 'straight' : 'curve'); history.replaceState(null, '', `?${query}`); named(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) select(null); if (false && ['ArrowLeft', 'ArrowRight'].includes(e.key) && !e.target.closest('input,select,dialog')) cycle(e.key === 'ArrowLeft' ? -1 : 1); });

const fit = () => { w = stage.clientWidth; h = stage.clientHeight; canvas.width = w * sharp(); canvas.height = h * sharp(); dirty = ''; unit = V.tilt ? Math.min(w / 980, h / (V.span ? 900 : 760)) : Math.min(w, h) / 970; if (phone.matches && V.span) unit = Math.min(w / 700, h / 900); side = null; if (stars.length) arrange(); };
document.body.classList.toggle('landing', landing); document.body.classList.toggle('still', still);
new ResizeObserver(fit).observe(stage); fit(); load();
// On the landing it only runs while it is in sight. In a hidden tab the browser stops it.
if (landing) new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was) { last = seenAt = performance.now(); gaps = []; requestAnimationFrame(frame); } if (!visible) $('state').textContent = 'parada: fuera de la vista'; }).observe(stage);
else requestAnimationFrame(frame);
if (V.names) $('auto').parentElement.hidden = true, $('auto').parentElement.style.display = 'none';
// `?span=38&pick=name` opens with that much time and that Opportunity selected.
if (V.span && +query.get('span')) { span = spanTo = +query.get('span'); spans(); arrange(); }
if (query.get('pick')) select(stars.find((s) => s.next && s.o.es.startsWith(query.get('pick'))));
