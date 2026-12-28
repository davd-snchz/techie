// PROTOTYPE. The switcher, the data and the provisional details, shared by the three variants.
const query = new URLSearchParams(location.search), chosen = VIEWS[query.get('variant')] ? query.get('variant') : 'D', narrow = matchMedia('(max-width:800px)'), variant = chosen !== 'D' ? chosen : narrow.matches ? 'C' : 'A', scene = SCENES[query.get('data')] ? query.get('data') : 'normal';
const DATA = SCENES[scene].items, CALENDAR = SCENES[scene].calendar;
document.getElementById('root').innerHTML = VIEWS[variant][1];
document.body.dataset.variant = variant;
const visit = (name, value) => { query.set(name, value); location.search = query; };
// The chosen one is A on a wide screen and C on a phone.
if (chosen === 'D') narrow.addEventListener('change', () => location.reload());
const cycle = (step) => { const all = Object.keys(VIEWS); visit('variant', all[(all.indexOf(chosen) + step + all.length) % all.length]); };
{
  const bar = document.getElementById('switcher'), pick = bar.querySelector('select');
  bar.querySelector('b').textContent = chosen === 'D' ? VIEWS.D[0] : `${chosen} · ${VIEWS[chosen][0]}`;
  pick.innerHTML = Object.entries(SCENES).map(([id, s]) => `<option value="${id}" ${id === scene ? 'selected' : ''}>${s.label}</option>`).join('');
  pick.addEventListener('change', () => visit('data', pick.value));
  bar.addEventListener('click', (e) => { const step = e.target.dataset?.step; if (step) cycle(+step); });
  addEventListener('keydown', (e) => { if (['ArrowLeft', 'ArrowRight'].includes(e.key) && !e.target.closest('input,textarea,select,#lanes,dialog')) cycle(e.key === 'ArrowLeft' ? -1 : 1); });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (!b) return; const sheet = document.getElementById('sheet'); sheet.firstElementChild.innerHTML = DATA.find((o) => o.id === b.dataset.open).sheet; sheet.showModal(); });
}
