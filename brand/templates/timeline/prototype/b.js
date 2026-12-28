// PROTOTYPE, variant B. One lane per Opportunity, true to time: the whole window as a blade, the Event as a burst.
const root = document.getElementById('lanes'), phone = matchMedia('(max-width:800px)');
let zoom = 22, open = null;
const paint = () => {
  const side = phone.matches ? 0 : 330, now = side + (phone.matches ? 26 : 60), z = phone.matches ? zoom * 0.6 : zoom, X = (d) => now + d * z, width = Math.max(root.clientWidth, X(CALENDAR.last));
  const T = 'var(--text)', BG = 'var(--bg)', left = root.scrollLeft, top = root.scrollTop;
  const every = z > 16 ? 7 : z > 7 ? 14 : 28;
  let ruler = '';
  for (let d = every; d < CALENDAR.last; d += every) ruler += `<text x="${X(d)}" y="42" text-anchor="middle" class="line-day">${CALENDAR.days[d]}</text>`;
  for (const [d, name] of CALENDAR.months) ruler += `<text x="${X(d) + 5}" y="18" class="line-month">${name}</text><path d="M${X(d)} 4V52" stroke="var(--muted)"/>`;
  const months = CALENDAR.months.map(([d]) => `M${X(d)} 0V400`).join('');
  const lane = (o, first) => {
    const tall = first && !phone.matches ? 190 : 70, y = tall === 190 ? 84 : 30, H = first ? 19 : 13, color = o.kind === 'closing' ? 'var(--urgent)' : T, applied = o.status === 'applied', pattern = `h-${o.id}`;
    let art = '', tip = null;
    if (o.window && o.window[1] >= 0) {
      const [a, b] = o.window, from = Math.max(a, -Math.floor((now - side) / z)), h = (H * (b - from)) / Math.max(1, b - a) + 1.5, look = applied ? `fill="${BG}" stroke="${T}" stroke-width="1.5"` : a > 0 ? `fill="url(#${pattern})" stroke="${T}" stroke-width="1.5"` : `fill="${color}"`;
      art += `<path d="M${X(from)} ${y - h}L${Math.max(X(b), X(from) + 6)} ${y}L${X(from)} ${y + h}Z" ${look}/>`;
      if (b === 0) art += star(X(0), y, 22, `fill="${color}"`, { waist: 0.12, minor: 0.42 });
      tip = X(b);
      if (applied) art += check(X(b) + 18, y, T, 0.7);
    }
    if (o.event && o.event[1] >= 0) {
      const [a, b] = o.event, x = X(Math.max(a, 0));
      if (tip !== null) art = `<path d="M${tip} ${y}H${x}" stroke="${T}" stroke-dasharray="2 5"/>` + art;
      if (b > a) art += `<path d="M${x} ${y - 7}L${Math.max(X(b), x + 26)} ${y}L${x} ${y + 7}Z" fill="${T}"/>`;
      art += burst(x, y, first ? 19 : 15, T);
      if (applied && tip === null) art += check(x - 32, y, T, 0.7);
    }
    let edge = -1e9;
    for (const d of o.dates) { const x = X(d.day) - 4; if (x > edge) { art += `<text x="${x}" y="${y + 33}" class="line-day" ${d.type === 'close' && o.kind === 'closing' ? 'style="fill:var(--urgent)"' : ''}>${({ open: 'abre ', close: 'cierra ', start: '', end: 'hasta ' })[d.type]}${d.on}</text>`; edge = x + 165; } }
    // What starts beyond the first screen says so next to today.
    if (X(o.dates[0].day) > root.clientWidth - 40 && !(o.window?.[0] <= 0)) art += `<text x="${now + 14}" y="${y + 5}" class="line-day">${o.dates[0].on} →</text>`;
    const isOpen = open === o.id;
    return `<li class="${first ? 'first' : ''} ${isOpen ? 'open' : ''}"><button type="button" class="lane" data-id="${o.id}" aria-expanded="${isOpen}" aria-label="${o.say}" style="width:${width}px"><span class="who">${first ? o.count : ''}<span class="name">${o.name}</span>${first ? '' : `<span class="mono ${o.kind === 'closing' ? 'u' : 'm'}">${o.sentence}</span>`}</span><svg width="${width}" height="${tall}" aria-hidden="true"><defs>${hatch(pattern, T, BG)}</defs><path d="${months}" stroke="var(--line)"/><path d="M${now} 0V400" stroke="${T}" stroke-width="2"/>${art}</svg></button>${isOpen ? `<div class="more">${o.meta}<p class="mono">${o.dates.map((d) => `${d.words} · ${d.on}`).join('<br>')}</p>${o.acts}</div>` : ''}</li>`;
  };
  root.innerHTML = `<div class="ruler" style="width:${width}px"><svg width="${width}" height="54" aria-hidden="true">${ruler}<rect x="${now - 26}" y="26" width="52" height="24" fill="${T}"/><text x="${now}" y="43" text-anchor="middle" class="line-now">${CALENDAR.today}</text></svg></div><ul>${DATA.map((o, i) => lane(o, !i)).join('')}</ul>`;
  root.scrollLeft = left; root.scrollTop = top;
};
root.addEventListener('click', (e) => { const b = e.target.closest('.lane'); if (!b) return; open = open === b.dataset.id ? null : b.dataset.id; paint(); root.querySelector(`[data-id="${b.dataset.id}"]`).focus({ preventScroll: true });
  // Opening a lane brings its next date into view.
  const o = DATA.find((o) => o.id === open), side = phone.matches ? 26 : 390, x = o && side + o.dates[0].day * (phone.matches ? zoom * 0.6 : zoom);
  if (o && (x > root.scrollLeft + root.clientWidth - 160 || x < root.scrollLeft + side)) root.scrollTo({ left: Math.max(0, x - root.clientWidth * 0.55), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => { zoom = +b.dataset.zoom; document.querySelectorAll('[data-zoom]').forEach((o) => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); }); paint(); }));
addEventListener('resize', paint);
paint();
