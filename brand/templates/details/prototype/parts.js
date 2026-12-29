// PROTOTYPE. Small pieces that the three variants share: no layout here.
const VIEWS = {};
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const btn = (words, act, { glyph, cls = '', only = false, off = false } = {}) => `<button type="button" class="btn ${cls} ${only ? 'only' : ''}" data-act="${act}" ${only ? `aria-label="${words}" title="${words}"` : ''} ${off ? 'disabled' : ''}>${glyph ? icon(glyph) : ''}${only ? '' : words}</button>`;
const link = (words, act) => `<button type="button" class="link" data-act="${act}">${words}</button>`;
const tabs = (path, list, on) => `<div class="tabs">${list.map(([id, words]) => `<button type="button" class="tab ${id === on ? 'on' : ''}" aria-pressed="${id === on}" data-act="set:${path}:${id}">${words}</button>`).join('')}</div>`;
const STATUS = [['pending', 'Pendiente'], ['applied', 'Solicitada'], ['discarded', 'Descartada']], MODES = [['in-person', 'Presencial'], ['online', 'En línea'], ['both', 'Ambas']];
const get = (path, o = S.draft) => path.split('.').reduce((n, key) => n?.[key], o);
const input = (path, { type = 'text', hint = '', label, glyph = '', rows = 0, mono = false } = {}) => `<span class="box ${mono ? 'mono' : ''}">${glyph ? icon(glyph) : ''}${rows ? `<textarea rows="${rows}" data-in="${path}" aria-label="${label}" placeholder="${hint}" maxlength="2000">${esc(get(path))}</textarea>` : `<input type="${type}" data-in="${path}" aria-label="${label}" placeholder="${hint}" value="${esc(get(path))}" ${path === 'title' ? 'maxlength="120"' : ''}>`}</span>`;
const live = (name) => `<div data-live="${name}"></div>`;
const field = (path, label, options = {}) => `<div class="field" data-at="${path}"><span class="label row far">${label}${options.limit ? `<span class="mono m" data-live="n:${path}"></span>` : ''}</span>${input(path, { label, ...options })}${live(`p:${path}`)}</div>`;
/** One date: the day, and only if asked for, its time and its zone. */
const moment = (path, label) => {
  const d = get(path), open = d.time || S.times.has(path);
  return `<div class="field" data-at="${path}"><span class="label">${label}</span>${input(`${path}.date`, { type: 'date', label, mono: true })}${open ? `<div class="time">${input(`${path}.time`, { type: 'time', label: `Hora. ${label}`, mono: true })}<span class="box"><select data-in="${path}.zone" aria-label="Zona horaria">${Object.entries(ZONES).map(([id, words]) => `<option value="${id}" ${id === d.zone ? 'selected' : ''}>${words}</option>`).join('')}</select></span></div>` : ''}${live(`z:${path}`)}${open ? link('Quitar hora', `untime:${path}`) : link('Añadir hora', `time:${path}`)}${live(`p:${path}`)}</div>`;
};
const picks = () => `<div class="picks">${Object.entries(categories).map(([id, c]) => `<button type="button" class="chip ${S.draft.category === id ? 'on' : ''}" aria-pressed="${S.draft.category === id}" data-act="set:category:${S.draft.category === id ? '' : id}">${icon(id)}${c.es}</button>`).join('')}</div>`;
const seen = (p) => !p.late || S.tried;
const problem = (p) => `<div class="${p.stop ? 'error' : 'warn'}" ${p.stop ? 'role="alert"' : ''}>${icon(p.stop ? 'alert' : 'date')}<span>${p.words} ${p.fix ? link(p.fix[0], `fix:${p.fix[1]}:${p.fix[2]}`) : ''}${p.see ? link(p.see, 'see') : ''}</span></div>`;
/** Everything that changes while the person types, without touching the field in use. */
function refresh() {
  const list = problems(S.draft, S.mode).filter(seen), o = S.draft;
  for (const el of document.querySelectorAll('[data-live]')) {
    const [kind, path] = el.dataset.live.split(':');
    if (kind === 'n') el.textContent = `${o[path].length}/${path === 'title' ? 120 : 2000}`;
    if (kind === 'p') { const mine = list.filter((p) => p.at === path); el.innerHTML = mine.map(problem).join(''); el.closest('.field')?.classList.toggle('is-error', mine.some((p) => p.stop)); }
    if (kind === 'all') el.innerHTML = S.tried ? list.filter((p) => p.stop).map(problem).join('') : '';
    if (kind === 'z') { const d = get(path); el.innerHTML = d?.date && abroad(d) ? `<p class="m small">Para ti: ${say(d)}</p>` : ''; }
    if (kind === 'preview') el.innerHTML = preview(o);
    if (kind === 'count') el.innerHTML = ready(o) ? count(o) : '';
  }
}
const urgent = (o) => situation(plain(o)) === 'closing';
/** The number, always with its verb. */
function count(o) {
  const p = plain(o), kind = situation(p);
  if (['passed', 'discarded'].includes(kind)) return `<p class="h2">${sentence(p, 'es')}</p>`;
  const n = nextDay(p), word = ['hoy', 'mañana'][n], left = kind === 'open' || kind === 'closing' || (kind === 'applied' && !o.event);
  const verb = left ? 'Cierra' : { unopened: 'Abre', running: 'Termina' }[kind] ?? 'Empieza';
  const [a, b, c] = word ? [verb, word, ''] : [left ? 'Quedan' : `${verb} en`, n, 'días'];
  return `<div class="count xl ${word ? 'word' : ''} ${urgent(o) ? 'u' : ''}"><span>${a}</span><b>${b}</b>${c ? `<span>${c}</span>` : ''}</div>`;
}
const preview = (o) => `<div class="stack"><h3 class="h3">${esc(o.title) || 'Sin título'}</h3>${ready(o) ? `<p class="${urgent(o) ? 'u' : ''}"><b>${sentence(plain(o), 'es')}</b></p>${strip(o)}` : '<p class="m">Pon una fecha y verás cuánto queda.</p>'}</div>`;
/** Its Application Window and its Event, true to time, from today. */
function strip(o, W = 640) {
  const p = plain(o), kind = situation(p), over = ['passed', 'discarded'].includes(kind), ink = over ? 'var(--muted)' : 'var(--text)';
  const from = Math.min(0, p.window && o.window.opens.date ? Math.max(p.window[0], -30) : 0, p.window?.[1] ?? 0) - 2, to = Math.max(p.window?.[1] ?? 0, p.event?.[1] ?? 0, 14) * 1.06 + 2, x = (d) => 16 + ((Math.max(d, from) - from) / (to - from)) * (W - 48), y = 34;
  const fill = kind === 'closing' ? 'fill="var(--urgent)"' : kind === 'open' ? 'fill="var(--text)"' : kind === 'unopened' ? 'fill="url(#h)" stroke="var(--text)" stroke-width="1.5"' : `fill="var(--bg)" stroke="${ink}" stroke-width="1.5"`;
  let out = `<path d="M0 ${y + 24}H${W}" stroke="var(--line)"/><path d="M${x(0)} 6V${y + 24}" stroke="var(--text)" stroke-width="1.5"/><text x="${x(0)}" y="${y + 42}" class="line-day" text-anchor="middle">hoy</text>`;
  if (p.window) { const a = x(o.window.opens.date ? p.window[0] : Math.min(0, p.window[1] - 1)), b = Math.max(x(p.window[1]), a + 8); out += `<path d="M${a} ${y - 13}L${b} ${y}L${a} ${y + 13}Z" ${fill}/>`; if (o.status === 'applied') out += check(b + 16, y, ink, 0.8); }
  if (p.event) { if (p.event[1] > p.event[0]) out += `<path d="M${x(p.event[0])} ${y - 7}L${x(p.event[1]) + 18} ${y}L${x(p.event[0])} ${y + 7}Z" fill="${ink}"/>`; out += burst(x(p.event[0]), y, 17, ink); }
  return `<svg viewBox="0 0 ${W} 82" width="100%" aria-hidden="true"><defs>${hatch('h', 'var(--text)', 'none')}</defs>${out}</svg>`;
}
/** The dates in words, with the time of the source when it is another one. */
const dates = (o) => [o.window?.opens.date && ['Abre', o.window.opens], o.window && ['Cierra', o.window.closes], o.event && ['Empieza', o.event.starts], o.event?.ends.date && ['Termina', o.event.ends]].filter(Boolean).map(([verb, d]) => ({ verb, words: say(d), source: abroad(d), red: verb === 'Cierra' && urgent(o) }));
const dateList = (o) => `<ul class="dates">${dates(o).map((d) => `<li><b>${d.verb}</b><span class="mono ${d.red ? 'u' : ''}">${d.words}${d.source ? `<br><span class="m">${d.source}</span>` : ''}</span></li>`).join('')}</ul>`;
const place = (o) => [o.mode === 'both' ? 'Presencial o en línea' : MODES.find(([id]) => id === o.mode)?.[1], o.place].filter(Boolean).map(esc).join(' · ');
const facts = (o) => [o.category && [o.category, categories[o.category].es], (o.mode || o.place) && [o.mode === 'online' ? 'online' : 'place', place(o)], o.origin && [o.origin.icon, o.origin.words]].filter(Boolean).map(([glyph, words]) => `<li>${icon(glyph)}${words}</li>`).join('');
const host = (o) => o.link.replace(/^https?:\/\//, '').split('/')[0];
const passed = (o) => situation(plain(o)) === 'passed';
/** The share button says where it leads. */
const share = (o, options = {}) => (o.post === 'mine' ? btn('Ver tu publicación', 'note:Abriría tu publicación en el Feed.', { glyph: 'feed', ...options }) : o.post === 'original' ? btn('Ver la original en el Feed', 'note:Es una copia: mientras la original siga en el Feed, no se publica otra vez.', { glyph: 'feed', ...options }) : passed(o) ? '' : btn('Publicar en el Feed', 'publish', { glyph: 'feed', ...options }));
const didApply = (o) => (passed(o) && o.event && dayOf(o.event.starts) >= 0 ? `<div class="notice">${icon('date')}<p>El plazo ya cerró. Si llegaste a solicitarla, el evento vuelve a tu Timeline.</p>${btn('La solicité', 'set:status:applied')}</div>` : '');
const TITLES = { add: ['Añadir una oportunidad', 'Añadir'], edit: ['Editar', 'Guardar'], post: ['Añadir a tu Timeline', 'Añadir'], publish: ['Publicar en el Feed', 'Publicar'] };
const intro = () => ({ post: `<p class="m">Es tu propia copia. Cambia lo que necesites.</p>`, publish: `<div class="notice">${icon('feed')}<p>Podrá verla cualquiera, con tu nombre público. Lo que cambies aquí solo cambia la publicación.</p></div>` })[S.mode] ?? '';
