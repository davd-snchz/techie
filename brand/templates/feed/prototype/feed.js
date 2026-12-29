// PROTOTYPE. State lives in memory. Every change redraws the screen.
const NAMES = { E: 'Elegida', A: 'Lista', B: 'Índice', C: 'Carteles' }, PAGE = 20;
const $ = (s, root = document) => root.querySelector(s);
const screen = $('.screen'), sheet = $('#sheet');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const icon = (n) => ICONS[n];
const hash = new URLSearchParams(location.hash.slice(1));
const S = { v: NAMES[hash.get('variant')] ? hash.get('variant') : 'E', data: SCENES[hash.get('data')] ? hash.get('data') : 'normal', session: 'in', phone: hash.has('phone'), red: true, view: 'feed', id: null, sort: 'new', cat: '', mode: '', q: '', shown: PAGE, open: null, menu: null };
let posts, own, order;
const load = () => { posts = structuredClone(SCENES[S.data]); own = structuredClone(OWN); };
const find = (id) => posts.find((p) => p.id === id);
const alive = () => posts.filter((p) => !p.passed);

// The order is taken once and kept: voting never moves what the person is looking at.
const arrange = () => {
  const q = plain(S.q.trim());
  order = alive().filter((p) => (!S.cat || p.category === S.cat) && (!S.mode || p.mode === S.mode || p.mode === 'both') && (!q || plain(`${p.title} ${p.desc} ${p.place}`).includes(q)))
    .sort((a, b) => (S.sort === 'top' && b.votes - a.votes) || a.ago - b.ago).map((p) => p.id);
  S.shown = PAGE;
  if (!order.includes(S.open)) S.open = null;
};

const btn = (label, act, { id = '', glyph, cls = '', only, off } = {}) => `<button type="button" class="btn ${cls} ${only ? 'only' : ''}" data-act="${act}" data-id="${id}" ${only ? `aria-label="${label}"` : ''} ${off ? 'disabled' : ''}>${glyph ? icon(glyph) : ''}${only ? '' : label}</button>`;
const row = (...x) => `<div class="row fill">${x.join('')}</div>`;
const small = (glyph, words) => `<span class="row m" style="gap:6px;font-size:14px">${icon(glyph)}${words}</span>`;
const notice = (glyph, text, action = '') => `<div class="notice">${icon(glyph)}<p>${text}</p>${action}</div>`;

// Pieces of a Post ----------------------------------------------------
const vote = (p, wide) => {
  const n = `<span>${p.votes.toLocaleString('es')}</span>`, cls = wide ? 'flat' : '';
  if (p.mine) return `<span class="vote still ${cls}" title="Tu publicación" aria-label="${p.votes} votos">${icon('vote')}${n}</span>`;
  return `<button type="button" class="btn vote ${cls} ${p.voted ? 'on' : ''}" data-act="vote" data-id="${p.id}" aria-pressed="${p.voted}" aria-label="Votar, ${p.votes} votos" ${p.passed || S.session === 'blocked' ? 'disabled' : ''}>${icon('vote')}${n}</button>`;
};
const add = (p, cls = '', label = 'Añadir') => p.copied ? `<button type="button" class="have" data-act="mine" data-id="${p.id}">${icon('applied')}Ya está en tu Timeline</button>` : p.mine ? `<span class="tag"><span>Tu publicación</span></span>` : btn(label, 'add', { id: p.id, glyph: 'add', cls });
const more = (p) => `<span class="more">${btn('Más', 'menu', { id: p.id, glyph: 'menu', cls: 'quiet', only: true })}${S.menu === p.id ? `<span class="menu">${p.mine
  ? (S.session === 'blocked' ? '' : item('edit', 'Editar', 'edit', p)) + item('copy', 'Copiar enlace', 'copy', p) + item('remove', 'Eliminar', 'delete', p)
  : item('copy', 'Copiar enlace', 'copy', p) + (p.reported ? `<button type="button" disabled>${icon('report')}Ya la denunciaste</button>` : S.session === 'blocked' ? '' : item('report', 'Denunciar', 'report', p))}</span>` : ''}</span>`;
const item = (glyph, label, act, p) => `<button type="button" data-act="${act}" data-id="${p.id}">${icon(glyph)}${label}</button>`;
const link = (p) => p.link ? small('open', p.link) : small('unlinked', 'Sin enlace');
const byline = (p) => `<p class="m by">${esc(p.by)} · ${p.posted}${p.edited ? ` · editada el ${p.edited}` : ''}</p>`;
const title = (p, cls = 'h3') => `<h2 class="${cls}"><button type="button" class="title" data-act="post" data-id="${p.id}">${esc(p.title)}</button></h2>`;
const dates = (p) => `<p class="mono">${p.dates.map(([a, b]) => `${a}: ${b}`).join('<br>')}</p>`;

// Controls ------------------------------------------------------------
const search = () => `<div class="field"><span class="box">${icon('search')}<input id="q" type="search" value="${esc(S.q)}" placeholder="Buscar por título, descripción o lugar" aria-label="Buscar"></span></div>`;
const select = (name, all, list) => `<label class="pick ${S[name] ? 'on' : ''}"><select data-filter="${name}" aria-label="${all}"><option value="">${all}</option>${list.map(([v, w]) => `<option value="${v}" ${S[name] === v ? 'selected' : ''}>${w}</option>`).join('')}</select></label>`;
const MODES = [['in-person', 'Presencial'], ['online', 'En línea']];
const selects = () => select('cat', 'Categoría', CATEGORIES) + select('mode', 'Modalidad', MODES);
const tabs = () => `<div class="tabs" role="group" aria-label="Orden">${[['new', 'Recientes'], ['top', 'Más votadas']].map(([v, w]) => `<button type="button" class="tab ${S.sort === v ? 'on' : ''}" data-act="sort" data-id="${v}" aria-pressed="${S.sort === v}">${w}</button>`).join('')}</div>`;
const publish = () => S.session === 'out' ? '' : btn('Publicar', 'choose', { glyph: 'feed', cls: 'main', off: S.session === 'blocked' });
const mineLink = () => S.session === 'out' ? '' : `<button type="button" class="nav wide-only" data-act="my">Mis publicaciones</button>`;
const lines = `<svg width="240" height="80" viewBox="0 35 240 80" aria-hidden="true"><path d="M0 70L170 75L0 84ZM40 50L150 56L40 58ZM70 98L160 94L70 103Z" fill="var(--text)"/><path d="M206 41L211 70L240 75L211 80L206 109L201 80L172 75L201 70Z" fill="none" stroke="var(--text)" stroke-width="1.5"/></svg>`;
const nothing = () => !alive().length
  ? `<div class="empty">${lines}<h2 class="h2">Todavía no hay nada publicado</h2><p class="m">Comparte una de tus oportunidades para que otras personas la añadan.</p>${S.session === 'out' ? btn('Entrar', 'signin', { cls: 'main' }) : publish()}</div>`
  : `<div class="empty"><h2 class="h2">Nada coincide</h2><p class="m">Prueba con otras palabras o con menos filtros.</p>${btn('Quitar filtros', 'clear')}</div>`;
const rest = () => { const n = order.length - S.shown; return n > 0 ? `<div class="empty">${btn(`Ver ${Math.min(n, PAGE)} más`, 'more')}</div>` : order.length > 6 ? '<p class="m end">No hay más.</p>' : ''; };
const shown = () => order.slice(0, S.shown).map(find);

// A. List: the brand's drawing ----------------------------------------
const VariantA = {
  head: () => `<div class="row far"><h1 class="h1">Feed</h1><div class="row">${mineLink()}${publish()}</div></div><div class="stack">${search()}<div class="row far"><div class="row" style="gap:4px">${selects()}</div>${tabs()}</div></div>`,
  list: () => `<ul>${shown().map((p) => `<li class="post ${calm(p)}">${vote(p)}<div class="stack" style="gap:6px">${title(p)}${p.when}${p.shape}<div class="row" style="gap:4px 16px">${p.facts}${link(p)}</div>${byline(p)}</div><div class="do row">${add(p)}${more(p)}</div></li>`).join('')}</ul>`,
  cls: 'narrow',
};

// B. Index: thin rows, only one speaks --------------------------------
const speak = (p) => `<article class="speak ${calm(p)}">${p.xl}<div class="stack tight">${title(p, 'h2')}${byline(p)}</div>${dates(p)}<div class="row" style="gap:4px 16px">${p.facts}${link(p)}</div><p class="text cut">${esc(p.desc)}</p>${p.desc.length > 160 ? `<button type="button" class="under phone-only" style="justify-self:start" data-act="post" data-id="${p.id}">Leer entera</button>` : ''}${row(add(p, 'main', 'Añadir a mi Timeline'), p.link ? btn('Abrir web', 'web', { id: p.id, glyph: 'open' }) : '')}<div class="row">${vote(p, true)}${more(p)}</div></article>`;
const VariantB = {
  head: () => `<div class="row far"><h1 class="h1">Feed</h1><div class="row">${mineLink()}${publish()}</div></div><div class="strip">${tabs()}${search()}<div class="row" style="gap:4px">${selects()}</div></div>`,
  list: () => {
    const on = find(S.open) ?? (S.phone || innerWidth <= 700 ? null : find(order[0]));
    return `<div class="index"><ul>${shown().map((p) => `<li class="${p === on ? 'on' : ''} ${calm(p)}"><button type="button" class="line" data-act="speak" data-id="${p.id}" aria-expanded="${p === on}"><span class="n">${icon('vote')}${p.votes.toLocaleString('es')}</span><span><b class="h3">${esc(p.title)}</b>${p.when}</span>${p.copied ? icon('applied') : ''}</button>${p === on ? `<div class="phone-only">${speak(p)}</div>` : ''}</li>`).join('')}</ul><aside class="wide-only">${on ? speak(on) : ''}</aside></div>`;
  },
  cls: '',
};

// C. Posters: the time left is the largest thing -----------------------
const VariantC = {
  head: () => `<div class="row far"><div class="orders" role="group" aria-label="Orden"><button type="button" class="h1 ${S.sort === 'new' ? 'on' : ''}" data-act="sort" data-id="new" aria-pressed="${S.sort === 'new'}">Recientes</button><button type="button" class="h1 ${S.sort === 'top' ? 'on' : ''}" data-act="sort" data-id="top" aria-pressed="${S.sort === 'top'}">Más votadas</button></div><div class="row">${mineLink()}${publish()}</div></div><div class="stack">${search()}<div class="chips">${CATEGORIES.map(([v, w]) => `<button type="button" class="chip ${S.cat === v ? 'on' : ''}" data-act="cat" data-id="${v}" aria-pressed="${S.cat === v}">${icon(v)}${w}</button>`).join('')}${select('mode', 'Modalidad', MODES)}</div></div>`,
  list: () => `<ul class="posters">${shown().map((p) => `<li><div class="row far top-line">${p.count}${p.shape}</div>${title(p, 'h2')}<div class="stack tight low">${dates(p)}<div class="row" style="gap:4px 16px">${p.facts}${link(p)}</div>${byline(p)}</div><div class="row far foot">${vote(p, true)}<span class="row" style="gap:0">${add(p)}${more(p)}</span></div></li>`).join('')}</ul>`,
  cls: '',
};
const narrow = () => S.phone || innerWidth <= 700;
/** The chosen one: the list on a wide screen, the index on a phone. */
const chosen = () => (narrow() ? VariantB : VariantA);
const VariantE = { head: () => chosen().head(), list: () => chosen().list(), get cls() { return chosen().cls; } };
const V = { E: VariantE, A: VariantA, B: VariantB, C: VariantC };
/** Already applied to or discarded: its closing date asks for nothing, so it is not red. */
const calm = (p) => (p.settled ? 'calm' : '');
let was = narrow(); addEventListener('resize', () => { if (was !== narrow()) { was = narrow(); draw(); } });

// Pages ---------------------------------------------------------------
const back = `<button type="button" class="nav" style="gap:8px" data-act="feed">${icon('back')}Feed</button>`;
const lost = `<div class="empty" style="padding-block:56px">${lines}<h1 class="h1">Esta publicación ya no existe</h1><p class="m">La eliminó su autor o se retiró.</p>${btn('Ver el Feed', 'feed', { cls: 'main' })}</div>`;
const postPage = () => {
  const p = find(S.id);
  if (!p) return lost;
  return `<div class="narrow stack wide ${calm(p)}">${back}${p.passed ? notice('date', `Esta publicación ya pasó. No está en el Feed.${p.mine ? ' Si corriges la fecha, volverá.' : ''}`, p.mine ? btn('Editar', 'edit', { id: p.id, glyph: 'edit' }) : '') : ''}
  <div class="stack tight"><h1 class="h1">${esc(p.title)}</h1>${byline(p)}</div>${p.passed ? p.when : p.xl}<div>${p.long}${dates(p)}</div>
  ${p.desc ? `<p class="text" style="font-size:18px">${esc(p.desc)}</p>` : ''}<div class="row" style="gap:4px 16px">${p.facts}</div>
  ${p.link ? `<button type="button" class="site" data-act="web" data-id="${p.id}">${icon('open')}<span><b class="h3">${p.link}</b><span class="m">Se abre fuera de Techie</span></span></button>` : `<p class="m row">${icon('unlinked')}No tiene enlace: compruébala antes de fiarte.</p>`}
  <div class="row fill page-do">${p.passed ? '' : add(p, 'main', 'Añadir a mi Timeline')}${vote(p, true)}${more(p)}</div></div>`;
};
const input = (label, id, value, { limit, long, note = '', mono } = {}) => `<div class="field"><label class="row far" for="${id}">${label}${limit ? `<span class="mono m" data-count="${id}">${value.length}/${limit}</span>` : ''}</label><span class="box ${mono ? 'mono' : ''}">${long ? `<textarea id="${id}" rows="4" maxlength="${limit}">${esc(value)}</textarea>` : `<input id="${id}" value="${esc(value)}" ${limit ? `maxlength="${limit}"` : ''}>`}</span><div data-note="${id}">${note}</div></div>`;
const dateFields = (p) => `<div class="pair">${p.dates.map(([a, b], i) => input(a, `f-date${i}`, b, { mono: true })).join('')}</div>`;
const clean = (s) => s.trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
const linkNote = (value, self) => {
  const same = value && alive().find((x) => x.link === clean(value) && x.id !== self);
  return !value.trim() ? `<p class="m row" style="font-size:14px;flex-wrap:nowrap">${icon('unlinked')}Sin enlace, nadie podrá comprobarla.</p>`
    : same ? `<div class="panel stack"><p><b>Ya hay una con este enlace.</b> Puedes votarla, o publicar la tuya igualmente.</p><div class="row" style="flex-wrap:nowrap">${vote(same)}<div><h3 class="h3">${esc(same.title)}</h3>${byline(same)}</div></div></div>` : '';
};
const formPage = () => {
  const editing = S.view === 'edit', p = editing ? find(S.id) : own.find((o) => o.id === S.id);
  return `<div class="narrow stack wide">${back}<h1 class="h1">${editing ? 'Editar publicación' : 'Publicar en el Feed'}</h1>${notice('feed', editing ? 'Conserva sus votos y dirá que está editada.' : 'Podrá verla cualquiera, con tu nombre público, <b>david</b>. Lo que cambies aquí solo cambia la publicación.')}
  ${input('Título', 'f-title', p.title, { limit: 120 })}${dateFields(p)}${input('Lugar', 'f-place', p.place)}${input('Enlace recomendado', 'f-link', p.link, { note: linkNote(p.link, p.id) })}${input('Descripción', 'f-desc', p.desc, { long: true, limit: 2000 })}
  ${row(btn(editing ? 'Guardar' : 'Publicar en el Feed', editing ? 'save' : 'send', { id: p.id, cls: 'main' }), btn('Cancelar', 'feed'))}</div>`;
};
const myPage = () => {
  const mine = posts.filter((p) => p.mine), line = (p) => `<li><div>${title(p)}${p.when}<p class="m by">${p.votes} ${p.votes === 1 ? 'voto' : 'votos'}${p.edited ? ` · editada el ${p.edited}` : ''}</p></div>${p.passed ? btn('Editar', 'edit', { id: p.id, glyph: 'edit' }) : more(p)}</li>`;
  const [now, past] = [mine.filter((p) => !p.passed), mine.filter((p) => p.passed)];
  if (!mine.length) return `<div class="narrow stack wide">${back}<div class="empty">${icon('feed')}<h1 class="h2">Aún no has publicado nada</h1><p class="m">Comparte una de tus oportunidades para que otras personas la añadan.</p>${publish()}</div></div>`;
  return `<div class="narrow stack wide">${back}<h1 class="h1">Mis publicaciones</h1>${now.length ? `<section class="stack"><h2 class="h2">En el Feed</h2><ul class="list">${now.map(line).join('')}</ul></section>` : ''}${past.length ? `<section class="stack"><h2 class="h2">Ya pasaron</h2><p class="m">Solo las ves tú. Corrige la fecha y volverán al Feed.</p><ul class="list">${past.map(line).join('')}</ul></section>` : ''}</div>`;
};

// Frame ---------------------------------------------------------------
const topBar = () => S.session === 'out'
  ? `<header class="top">${LOGO}<nav><span class="nav on">Feed</span></nav>${btn('Entrar', 'signin')}</header>`
  : `<header class="top">${LOGO}<nav><span class="nav">Timeline</span><span class="nav">Galaxia</span><button type="button" class="nav on" data-act="feed">Feed</button></nav><span class="wide-only row">${btn('Añadir', 'none', { glyph: 'add', cls: S.v === 'x' ? 'main' : '' })}${btn('Cuenta', 'none', { glyph: 'account', cls: 'quiet', only: true })}</span></header>`;
const bottom = () => S.session === 'out' ? '' : `<nav class="bar">${[['timeline', 'Timeline'], ['galaxy', 'Galaxia'], ['add', 'Añadir'], ['feed', 'Feed'], ['account', 'Cuenta']].map(([g, w]) => `<a class="${g === 'add' ? 'add' : g === 'feed' ? 'on' : ''}">${icon(g)}<span>${w}</span></a>`).join('')}</nav>`;
const feed = () => `<div class="${V[S.v].cls} stack wide">${S.session === 'blocked' ? notice('block', 'Tu cuenta está bloqueada. Puedes añadir a tu Timeline y eliminar tus publicaciones, pero no publicar, votar ni denunciar.') : ''}${V[S.v].head()}<div id="list"></div></div>`;
const list = () => { const at = $('#list'); if (at) at.innerHTML = order.length ? V[S.v].list() + rest() : nothing(); };
const VIEWS = { feed, post: postPage, publish: formPage, edit: formPage, my: myPage };
function draw() {
  const focus = document.activeElement?.dataset?.act && screen.contains(document.activeElement) ? document.activeElement.dataset : null, key = focus && `[data-act="${focus.act}"][data-id="${focus.id}"]`;
  document.body.dataset.v = S.v;
  document.body.classList.toggle('phone', S.phone);
  document.body.classList.toggle('colourless', !S.red);
  screen.innerHTML = `${topBar()}<main class="body">${VIEWS[S.view]()}</main>${bottom()}`;
  list();
  const menu = [...document.querySelectorAll('.more .menu')].find((e) => e.offsetParent);
  if (menu && menu.getBoundingClientRect().bottom > innerHeight - (S.phone || innerWidth <= 700 ? 130 : 56)) menu.classList.add('up');
  if (key) [...document.querySelectorAll(key)].find((e) => e.offsetParent)?.focus({ preventScroll: true });
  $('#switcher b').textContent = `${S.v} · ${NAMES[S.v]}`;
  $('#phone').textContent = S.phone ? 'Ver ancho' : 'Ver en móvil';
  $('#red').textContent = `Rojo: ${S.red ? 'sí' : 'no'}`;
  $('#data').value = S.data; $('#session').value = S.session;
  history.replaceState(history.state, '', `#variant=${S.v}&data=${S.data}${S.phone ? '&phone' : ''}`);
}
let kept = 0;
/** Going to a page and coming back leaves the Feed where it was. */
function go(view, id = null) {
  if (S.view === 'feed' && view !== 'feed') kept = scrollY;
  const from = S.view;
  $('#toast').innerHTML = '';
  Object.assign(S, { view, id, menu: null });
  draw();
  scrollTo(0, view === 'feed' && from !== 'feed' ? kept : 0);
}
let clock;
const toast = (text, label = '', act = '', id = '') => {
  clearTimeout(clock);
  $('#toast').innerHTML = `<div class="toast night"><span>${text}</span>${label ? `<button type="button" data-act="${act}" data-id="${id}">${label}</button>` : ''}</div>`;
  clock = setTimeout(() => ($('#toast').innerHTML = ''), 6000);
};
const layer = (name, html) => { $('#toast').innerHTML = ''; sheet.innerHTML = `<div class="stack"><div class="row far" style="flex-wrap:nowrap"><h2 class="h2">${name}</h2>${btn('Cerrar', 'close', { glyph: 'discard', cls: 'quiet', only: true })}</div>${html}</div>`; if (!sheet.open) sheet.showModal(); };
const signin = (why, then = '', id = '') => layer('Entra para seguir', `<p>${why}</p>${row(btn('Continuar con Google', 'enter', { id: `${then}:${id}`, cls: 'main' }), btn('Usar mi correo', 'enter', { id: `${then}:${id}` }))}`);

const ACTS = {
  none: () => toast('Eso no está en este prototipo.'),
  feed: () => { if (S.view === 'feed') { arrange(); draw(); scrollTo(0, 0); } else go('feed'); },
  post: (id) => go('post', id), my: () => go('my'),
  speak: (id) => { S.open = S.open === id && (S.phone || innerWidth <= 700) ? null : id; S.menu = null; draw(); },
  sort: (id) => { S.sort = id; arrange(); draw(); },
  cat: (id) => { S.cat = S.cat === id ? '' : id; arrange(); draw(); },
  clear: () => { Object.assign(S, { q: '', cat: '', mode: '' }); arrange(); draw(); },
  more: () => { S.shown += PAGE; list(); },
  menu: (id) => { S.menu = S.menu === id ? null : id; draw(); },
  close: () => sheet.close(),
  web: (id) => toast(`Se abriría ${find(id).link}`),
  mine: () => toast('Se abriría tu copia, en la Timeline.'),
  copy: () => { S.menu = null; draw(); toast('Enlace copiado.'); },
  vote: (id) => {
    if (S.session === 'out') return signin('Votar necesita una cuenta. Volverás a donde estabas.', 'vote', id);
    const p = find(id); p.voted = !p.voted; p.votes += p.voted ? 1 : -1;
    if (S.view === 'publish') { const note = $('[data-note="f-link"]'); note.innerHTML = linkNote($('#f-link').value, S.id); } else draw();
  },
  add: (id) => {
    if (S.session === 'out') return signin('Entra para añadirla a tu Timeline. Volverás a donde estabas.', 'add', id);
    const p = find(id), same = p.link && own.find((o) => o.link === p.link);
    layer('Añadir a tu Timeline', `<p class="m">Es tu propia copia. Cambia lo que necesites.</p>${same ? notice('copy', `Ya tienes una con este enlace: <b>${esc(same.title)}</b>.`, `<button type="button" class="under" data-act="mine">Verla</button>`) : ''}${input('Título', 'a-title', p.title, { limit: 120 })}${dateFields(p)}<details><summary>Lugar, enlace y descripción</summary><div class="stack">${input('Lugar', 'a-place', p.place)}${input('Enlace', 'a-link', p.link)}${input('Descripción', 'a-desc', p.desc, { long: true, limit: 2000 })}</div></details>${row(btn('Añadir', 'added', { id, cls: 'main' }), btn('Cancelar', 'close'))}`);
  },
  added: (id) => { find(id).copied = true; sheet.close(); draw(); toast('Añadida a tu Timeline.', 'Verla', 'mine'); },
  report: (id) => {
    if (S.session === 'out') return signin('Denunciar necesita una cuenta.', 'report', id);
    S.menu = null; draw();
    layer('Denunciar publicación', `<p class="m">Su autor no sabrá quién la denuncia.</p><div class="reasons">${['Spam', 'Engañosa o fraudulenta', 'Ofensiva', 'Otro'].map((r) => `<label><input type="radio" name="reason" value="${r}">${r}</label>`).join('')}</div>${input('¿Algo más? (opcional)', 'r-text', '', { long: true, limit: 500 })}<div id="r-error"></div>${row(btn('Denunciar', 'reported', { id, cls: 'main' }), btn('Cancelar', 'close'))}`);
  },
  reported: (id) => {
    if (!$('[name=reason]:checked')) return void ($('#r-error').innerHTML = `<p class="error" role="alert">${icon('alert')}Elige un motivo.</p>`);
    find(id).reported = true; sheet.close(); draw(); toast('Denuncia enviada. La revisará la administración.');
  },
  choose: () => layer('¿Qué quieres publicar?', `<ul class="list">${own.map((o) => `<li><div><h3 class="h3">${esc(o.title)}</h3>${o.when}</div>${o.published ? `<span class="tag"><span>Publicada</span></span>` : btn('Elegir', 'chosen', { id: o.id })}</li>`).join('')}</ul>${btn('Crear una nueva', 'none', { glyph: 'add' })}<p class="m" style="font-size:14px">Si creas una nueva, también se guarda en tu Timeline.</p>`),
  chosen: (id) => { sheet.close(); go('publish', id); },
  send: (id) => {
    const o = own.find((x) => x.id === id), post = { ...o, id: `p-${id}`, title: $('#f-title').value, desc: $('#f-desc').value, link: clean($('#f-link').value), mine: true, votes: 0, ago: -1, posted: TODAY, edited: '' };
    o.published = true; posts.unshift(post); Object.assign(S, { sort: 'new', q: '', cat: '', mode: '', open: post.id }); arrange(); go('feed'); scrollTo(0, 0);
    toast('Publicada en el Feed.', 'Copiar enlace', 'copy');
  },
  edit: (id) => go('edit', id),
  save: (id) => { Object.assign(find(id), { title: $('#f-title').value, desc: $('#f-desc').value, link: clean($('#f-link').value), edited: TODAY }); go('post', id); toast('Cambios guardados.'); },
  delete: (id) => { S.menu = null; draw(); layer(`¿Eliminar «${esc(find(id).title)}»?`, `<p>Perderá sus ${find(id).votes} votos y no se puede deshacer. Las copias que otras personas añadieron se quedan.</p>${row(btn('Eliminar', 'deleted', { id, glyph: 'remove', cls: 'main' }), btn('Cancelar', 'close'))}`); },
  deleted: (id) => { posts = posts.filter((p) => p.id !== id); const o = own.find((x) => `p-${x.id}` === id); if (o) o.published = false; order = order.filter((x) => x !== id); sheet.close(); if (S.view === 'post') go('feed'); else draw(); toast('Publicación eliminada.'); },
  signin: () => signin('Con una cuenta puedes añadir, votar y publicar.'),
  enter: (what) => { const [act, id] = what.split(':'); S.session = 'in'; sheet.close(); draw(); if (act && !(act === 'vote' && find(id).voted) && !(act === 'add' && (find(id).copied || find(id).mine))) ACTS[act](id); },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) return ACTS[b.dataset.act](b.dataset.id);
  if (e.target === sheet) return sheet.close();
  if (S.menu && !e.target.closest('.menu')) { S.menu = null; draw(); }
});
document.addEventListener('input', ({ target: t }) => {
  if (t.id === 'q') { S.q = t.value; arrange(); list(); }
  if (t.id === 'f-link') $('[data-note="f-link"]').innerHTML = linkNote(t.value, S.id);
  const n = $(`[data-count="${t.id}"]`); if (n && t.id) n.textContent = `${t.value.length}/${t.maxLength}`;
});
document.addEventListener('change', ({ target: t }) => { if (t.dataset.filter) { S[t.dataset.filter] = t.value; arrange(); draw(); } });

// The bar of the prototype ---------------------------------------------
const step = (n) => { const all = Object.keys(NAMES); S.v = all[(all.indexOf(S.v) + n + all.length) % all.length]; if (S.view !== 'feed') S.view = 'feed'; S.menu = null; draw(); scrollTo(0, 0); };
document.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => step(+b.dataset.step)));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.menu) { S.menu = null; draw(); }
  if (sheet.open || e.target.closest?.('input,textarea,select')) return;
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
});
$('#data').onchange = (e) => { S.data = e.target.value; load(); arrange(); go('feed'); };
$('#session').onchange = (e) => { S.session = e.target.value; S.menu = null; if (['my', 'publish', 'edit'].includes(S.view)) S.view = 'feed'; draw(); };
$('#phone').onclick = () => { S.phone = !S.phone; S.open = null; draw(); };
$('#red').onclick = () => { S.red = !S.red; draw(); };
$('#jump').onchange = (e) => { if (e.target.value === 'my') { e.target.value = ''; return go('my'); } const to = { passed: 'taller', gone: 'x', long: 'intercambio' }[e.target.value]; e.target.value = ''; if (S.data === 'empty') { S.data = 'normal'; load(); arrange(); } go('post', to); };
load(); arrange(); draw();
