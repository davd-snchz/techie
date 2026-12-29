// PROTOTYPE. The state, in memory only, and the bar that switches variants and cases.
const query = new URLSearchParams(location.search), variant = VIEWS[query.get('variant')] ? query.get('variant') : 'C', scene = SCENES[query.get('data')] ? query.get('data') : 'urgent';
const visit = (name, value) => { query.set(name, value); location.search = query; };
const clone = (o) => JSON.parse(JSON.stringify(o));
var S = { mode: SCENES[scene][1], draft: clone(SCENES[scene][2]), saved: clone(SCENES[scene][2]), times: new Set(), tried: false, spot: '', slot: 'window.closes', month: 0, more: SCENES[scene][1] !== 'add', keep: false };
S.month = nextMonth(S.draft);
const from = S.mode;
const put = (path, value, o = S.draft) => { const keys = path.split('.'), last = keys.pop(); keys.reduce((n, key) => n[key], o)[last] = value; };
const PART = { window: () => ({ opens: none(), closes: none() }), event: () => ({ starts: none(), ends: none() }) };
const phone = matchMedia('(max-width:800px)');
function render() {
  const scroll = document.querySelector('.scroller')?.scrollTop, y = scrollY;
  document.getElementById('root').innerHTML = VIEWS[variant][1]();
  if (scroll) document.querySelector('.scroller')?.scrollTo(0, scroll);
  scrollTo(0, y);
  refresh();
}
let undo, timer;
function toast(words, back) { const el = document.getElementById('toast'); undo = back; el.innerHTML = `<div class="toast night"><span>${words}</span>${back ? '<button type="button" data-act="undo">Deshacer</button>' : ''}</div>`; clearTimeout(timer); timer = setTimeout(() => { el.innerHTML = ''; }, 6000); }
const go = (mode) => { S.mode = mode; S.tried = false; S.spot = ''; S.keep = false; S.times.clear(); render(); scrollTo(0, 0); };
/** In the live sheet a change is saved at once, unless a date is wrong. */
const settle = () => { if (variant === 'B' && S.mode === 'view') { const bad = problems(S.draft, 'edit').some((p) => p.stop); S.tried = true; if (bad) return false; S.saved = clone(S.draft); } return true; };
const ACTS = {
  set(path, value) {
    const old = S.draft[path];
    S.draft[path] = path === 'mode' && old === value ? '' : value;
    if (path === 'status') { S.saved.status = value; const before = old; toast({ pending: 'Vuelve a estar pendiente.', applied: S.draft.event ? 'Solicitada. El evento sigue a la vista.' : 'Solicitada.', discarded: 'Descartada. Está en tu lista de descartadas.' }[value], () => { S.draft.status = S.saved.status = before; render(); }); }
    settle(); render();
  },
  part(id) { S.kept ??= {}; if (S.draft[id]) { S.kept[id] = S.draft[id]; S.draft[id] = null; } else S.draft[id] = S.kept[id] ?? PART[id](); render(); },
  time(path) { S.times.add(path); render(); document.querySelector(`[data-in="${path}.time"]`)?.focus(); },
  untime(path) { S.times.delete(path); put(`${path}.time`, ''); put(`${path}.zone`, HOME); render(); },
  fix(path, day) { put(`${path}.date`, day); settle(); render(); },
  spot(id) {
    for (const p of ['window', 'event']) if (S.spot === p && S.draft[p] && !SLOTS.some(([s]) => s.startsWith(p) && get(s).date)) S.draft[p] = null;
    if (!settle() && S.mode === 'view' && !id) return render();
    S.spot = id; S.keep = false;
    if (PART[id]) S.draft[id] ??= PART[id]();
    render(); document.querySelector('.spot.open input,.spot.open textarea,[data-in="title"]')?.focus({ preventScroll: true });
  },
  drop(id) { if (S.mode === 'view' && !S.draft[id === 'window' ? 'event' : 'window']) return toast('Hace falta al menos una: el plazo o el evento.'); S.draft[id] = null; S.spot = ''; settle(); render(); },
  slot(path) { S.slot = path; const day = get(path)?.date; if (day && ![0, 1].includes(monthOf(day) - S.month)) S.month = monthOf(day); render(); },
  day(day) { const [p] = S.slot.split('.'), wasEmpty = !get(S.slot)?.date; S.draft[p] ??= PART[p](); put(`${S.slot}.date`, day); if (wasEmpty && S.slot === 'window.opens') S.slot = 'window.closes'; else if (wasEmpty && S.slot === 'event.starts') S.slot = 'event.ends'; render(); },
  clear(path) { const [p] = path.split('.'); put(path, none()); if (!SLOTS.some(([s]) => s.startsWith(p) && get(s).date)) S.draft[p] = null; render(); },
  month(step) { S.month += +step; render(); },
  edit() { S.month = nextMonth(S.draft); S.slot = S.draft.window ? 'window.closes' : 'event.starts'; go('edit'); },
  publish() { S.more = true; go('publish'); },
  duplicate() { S.draft = { ...clone(S.saved), title: `${S.saved.title} (copia)`.slice(0, 120), status: 'pending', post: '', origin: null }; go('add'); S.keep = true; render(); toast('Es una copia sin guardar. Cambia las fechas de esta ronda.'); },
  save() {
    S.tried = true;
    const stops = problems(S.draft, S.mode).filter((p) => p.stop);
    if (stops.length) { if (variant === 'B') { const id = stops[0].at.split('.')[0]; if (PART[id] || id === 'link') { S.spot = id; } } if (stops[0].at === 'link') S.more = true; render(); toast('No se ha guardado. Tu texto sigue aquí.'); return (document.querySelector('.is-error') ?? document.querySelector('.error'))?.scrollIntoView({ block: 'center' }); }
    const mode = S.mode;
    if (mode === 'publish') { S.draft = { ...clone(S.saved), post: 'mine' }; }
    S.saved = clone(S.draft); S.month = nextMonth(S.draft); go('view');
    toast({ publish: 'Publicado en el Feed.', edit: 'Cambios guardados.' }[mode] ?? 'Añadida a tu Timeline.');
  },
  cancel() { S.draft = clone(S.saved); go(from === 'view' ? 'view' : 'closed'); },
  close() { if (S.mode === 'view') return go('closed'); const dirty = JSON.stringify(S.draft) !== JSON.stringify(S.saved); if (dirty) return ask('¿Salir sin guardar?', 'Perderás lo que has escrito.', 'Salir', () => ACTS.cancel()); ACTS.cancel(); },
  open() { S.draft = clone(S.saved); go(from === 'view' ? 'view' : from); },
  delete() { ask(`¿Eliminar «${esc(S.saved.title)}»?`, `Es definitivo y no se puede deshacer.${S.saved.post === 'mine' ? ' Tu publicación seguirá en el Feed.' : ''}`, 'Eliminar', () => { go('closed'); toast('Eliminada. En el prototipo, recarga para recuperarla.'); }); },
  note(words) { toast(words); },
  see() { toast('Abriría la otra, sin perder lo que has escrito aquí.'); },
  undo() { undo?.(); document.getElementById('toast').innerHTML = ''; },
  no() { document.getElementById('ask').innerHTML = ''; },
  yes() { ACTS.no(); agreed(); },
};
let agreed;
function ask(title, words, verb, then) { agreed = then; document.getElementById('ask').innerHTML = `<div class="shade top-most"></div><div class="asking stack" role="alertdialog"><h3 class="h3">${title}</h3><p class="m">${words}</p><div class="row">${btn(verb, 'yes', { cls: 'main', glyph: verb === 'Eliminar' ? 'remove' : undefined })}${btn('Cancelar', 'no')}</div></div>`; document.querySelector('.asking [data-act=no]').focus(); }
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) { const [name, ...rest] = el.dataset.act.split(':'); return ACTS[name](...(['note', 'see'].includes(name) ? [rest.join(':')] : rest)); }
  const other = e.target.closest('a[href^="#"],.top .btn,.about .btn'); if (!other) return;
  e.preventDefault();
  if (/Añadir/.test(other.textContent)) visit('data', other.closest('.post') ? 'post' : 'add'); else if (/Ver ficha/.test(other.textContent)) visit('data', 'urgent');
});
document.addEventListener('input', (e) => { const path = e.target.dataset.in; if (!path) return; if (path === 'title') S.keep = true; put(path, e.target.value); refresh(); });
// The calendar follows a typed date only once the field is left, so that typing is not interrupted.
document.addEventListener('change', (e) => { if (variant === 'C' && /date$/.test(e.target.dataset.in ?? '')) render(); });
document.addEventListener('toggle', (e) => { if (e.target.matches?.('.rest')) S.more = e.target.open; }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (document.getElementById('ask').innerHTML) ACTS.no(); else if (!['closed'].includes(S.mode)) ACTS.close(); } });

const bar = document.getElementById('switcher'), cycle = (step) => { const all = Object.keys(VIEWS); visit('variant', all[(all.indexOf(variant) + step + all.length) % all.length]); };
if (query.has('inner')) bar.remove();
else {
  const small = query.get('size') === 'phone', group = (label, test) => `<optgroup label="${label}">${Object.entries(SCENES).filter(([, s]) => (s[1] === 'view') === test).map(([id, s]) => `<option value="${id}" ${id === scene ? 'selected' : ''}>${s[0]}</option>`).join('')}</optgroup>`;
  bar.innerHTML = `<button type="button" data-step="-1" aria-label="Variante anterior">←</button><b>${variant} · ${VIEWS[variant][0]}</b><button type="button" data-step="1" aria-label="Variante siguiente">→</button><select aria-label="Caso">${group('Ficha', true)}${group('Formulario', false)}</select><button type="button" id="size">${small ? 'Ancho' : 'Móvil'}</button>`;
  bar.addEventListener('click', (e) => { if (e.target.dataset.step) cycle(+e.target.dataset.step); if (e.target.id === 'size') visit('size', small ? 'wide' : 'phone'); });
  bar.querySelector('select').addEventListener('change', (e) => visit('data', e.target.value));
  addEventListener('keydown', (e) => { if (['ArrowLeft', 'ArrowRight'].includes(e.key) && !e.target.closest('input,textarea,select')) cycle(e.key === 'ArrowLeft' ? -1 : 1); });
  if (small && !phone.matches) { const inner = new URLSearchParams(query); inner.set('inner', '1'); document.body.classList.add('desk'); document.getElementById('root').innerHTML = `<iframe title="Móvil" src="?${inner}"></iframe>`; }
}
if (!document.body.classList.contains('desk')) render();
