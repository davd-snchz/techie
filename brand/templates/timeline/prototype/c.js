// PROTOTYPE, variant C. A vertical line, evenly spaced, with one branch per date and its time left written.
// Applications to the left and Events to the right; on a phone, all to the right.
const root = document.getElementById('tree');
let open = null;
const branches = DATA.flatMap((o) => o.dates.map((d, i) => ({ o, d, next: !i }))).sort((a, b) => (a.next && a.o.late) - (b.next && b.o.late) || a.d.day - b.d.day || b.next - a.next);
const lead = branches.findIndex((b) => b.next && b.o === DATA[0]);
branches.unshift(...branches.splice(lead, 1));
const limb = ({ o, d, next }) => {
  const T = 'var(--text)', BG = 'var(--bg)', color = o.kind === 'closing' && d.type === 'close' ? 'var(--urgent)' : T, event = ['start', 'end'].includes(d.type), id = `c-${o.id}-${d.type}`;
  const long = 34 + 86 * (1 - Math.min(1, Math.log(1 + d.day) / Math.log(200))), hollow = o.status === 'applied', y = 24, w = next ? 7 : 3;
  const fill = d.type === 'open' ? `url(#${id})` : hollow && !event ? BG : color;
  return `<svg width="150" height="48" aria-hidden="true"><defs>${hatch(id, T, BG)}</defs><path d="M0 ${y - w}L${long} ${y}L0 ${y + w}Z" fill="${fill}" stroke="${color}" stroke-width="1.2"/>${event ? burst(long + 6, y, next ? 15 : 10, T) : d.type === 'open' ? star(long + 4, y, 13, `fill="${BG}" stroke="${T}" stroke-width="1.5"`) : d.day === 0 ? star(long, y, 20, `fill="${color}"`, { waist: 0.12, minor: 0.42 }) : ''}</svg>`;
};
const paint = () => {
  let group = '', last = 0, out = `<li class="now"><span>${CALENDAR.today}</span></li>`;
  branches.forEach((b, i) => {
    const { o, d, next } = b, tail = next && o.late, name = tail ? 'Sin prisa' : d.day <= 7 ? CALENDAR.week : CALENDAR.months.filter(([m]) => m <= d.day).at(-1)?.[1] ?? CALENDAR.month;
    if (!tail && d.day - last >= 21) out += `<li class="gap">${CALENDAR.nothing.replace('#', Math.floor((d.day - last) / 7))}</li>`;
    if (name !== group) out += `<li class="head"><span>${(group = name)}</span></li>`;
    if (!tail) last = d.day;
    const event = ['start', 'end'].includes(d.type), red = o.kind === 'closing' && d.type === 'close', isOpen = open === i;
    out += `<li class="limb ${event ? 'right' : 'left'} ${i ? '' : 'first'} ${next ? '' : 'later'}" data-of="${o.id}"><button type="button" data-i="${i}" aria-expanded="${isOpen}">${limb(b)}<span class="text">${i ? `<span class="when ${red ? 'u' : ''}">${o.status === 'applied' ? '✓ ' : ''}${d.words}</span>` : o.count}<span class="name">${o.name}</span><span class="mono m">${d.on}${next ? '' : event ? ' · su evento' : ' · su cierre'}</span></span></button>${isOpen || !i ? `<div class="more">${o.meta}${o.acts}</div>` : ''}</li>`;
  });
  root.innerHTML = out;
};
const link = (id) => root.querySelectorAll('.limb').forEach((l) => l.classList.toggle('same', l.dataset.of === id));
root.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; open = open === +b.dataset.i ? null : +b.dataset.i; paint(); const again = root.querySelector(`[data-i="${b.dataset.i}"]`); again.focus({ preventScroll: true }); link(again.closest('.limb').dataset.of); });
root.addEventListener('pointerover', (e) => link(e.target.closest('.limb')?.dataset.of));
root.addEventListener('focusin', (e) => link(e.target.closest('.limb')?.dataset.of));
paint();
