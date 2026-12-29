// PROTOTYPE. C: a layer in the centre. The dates are painted on a calendar, and read on the same one.
const SLOTS = [['window.opens', 'Abre'], ['window.closes', 'Cierra'], ['event.starts', 'Empieza'], ['event.ends', 'Termina']];
function month(offset, o, editing) {
  const first = new Date(`${TODAY.slice(0, 8)}01T00:00Z`); first.setUTCMonth(first.getUTCMonth() + offset);
  const start = first.toISOString().slice(0, 10), size = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate(), day = (p) => { const d = get(p, o); return d?.date ? here(d).date : ''; };
  const [a, b, s, e] = SLOTS.map(([p]) => day(p)), red = ready(o) && urgent(o), cells = Array((first.getUTCDay() + 6) % 7).fill('<span></span>');
  for (let i = 0; i < size; i++) {
    const n = iso(away(start) + i), cls = [n === TODAY && 'today', n < TODAY && 'gone', b && n <= b && n >= (a || (b > TODAY ? TODAY : b)) && 'in', n === a && 'opens', n === b && `closes ${red ? 'red' : ''}`, s && n >= s && n <= (e || s) && 'ev'].filter(Boolean).join(' '), words = `${date(away(n), 'es', { year: true })}${n === b ? ', cierra' : n === a ? ', abre' : n === s ? ', empieza el evento' : ''}`;
    cells.push(editing ? `<button type="button" class="${cls}" data-act="day:${n}" aria-label="${words}"><i>${i + 1}</i></button>` : `<span class="${cls}" aria-label="${words}"><i>${i + 1}</i></span>`);
  }
  return `<div><p class="h3 center cap">${monthName(away(start), 'es')} ${start.slice(0, 4)}</p><div class="month cal">${[...'LMXJVSD'].map((d) => `<span class="m">${d}</span>`).join('')}${cells.join('')}</div></div>`;
}
const calendar = (o, editing) => `<div class="calendar"><div class="row far">${btn('Mes anterior', 'month:-1', { glyph: 'previous', only: true, cls: 'quiet' })}${btn('Mes siguiente', 'month:1', { glyph: 'next', only: true, cls: 'quiet' })}</div><div class="months">${month(S.month, o, editing)}${month(S.month + 1, o, editing)}</div><p class="key m small"><span><i class="k-in"></i>Plazo</span><span><i class="k-c"></i>Cierra</span><span><i class="k-e"></i>Evento</span></p></div>`;
/** The calendar opens on the month of the Next Date, or on the one of the date in hand. */
const monthOf = (day) => (+day.slice(0, 4) - +TODAY.slice(0, 4)) * 12 + +day.slice(5, 7) - +TODAY.slice(5, 7);
const nextMonth = (o) => (ready(o) ? monthOf(iso(nextDay(plain(o)))) : 0);
VIEWS.C = ['Calendario', () => {
  const o = S.draft, behind = `<div class="screen day tall">${BEHIND[['post', 'publish'].includes(S.mode) ? 'feed' : 'timeline']}</div>`;
  if (S.mode === 'closed') return behind;
  const wrap = (title, html, foot) => `${behind}<div class="shade" data-act="close"></div><section class="big" role="dialog" aria-label="${title}"><div class="cq"><div class="row far bar-top"><span class="h3">${title}</span>${btn('Cerrar', 'close', { glyph: 'discard', only: true, cls: 'quiet' })}</div><div class="scroller"><div class="halves">${html}</div></div><div class="foot stack">${foot}</div></div></section>`;
  if (S.mode === 'view') return wrap('Ficha', `<div class="stack"><h2 class="h2">${esc(o.title)}</h2>${count(o)}${didApply(o)}${dateList(o)}<ul class="facts">${o.link ? `<li>${icon('open')}${link(esc(host(o)), 'note:Abriría la web.')}</li>` : ''}${facts(o)}</ul>${o.text ? `<p class="text">${esc(o.text)}</p>` : ''}</div>${calendar(o, false)}`,
    `<div class="row far"><div>${tabs('status', STATUS, o.status)}</div><div class="row" style="gap:0">${btn('Editar', 'edit', { glyph: 'edit', cls: 'main' })}<details class="more"><summary class="btn">${icon('menu')}Más</summary><div class="menu"><button type="button" data-act="duplicate">${icon('duplicate')}Duplicar</button>${share(o).replace(/class="btn\s*"/, '')}<button type="button" data-act="delete">${icon('remove')}Eliminar</button></div></details></div></div>`);
  const slot = ([path, verb]) => { const d = get(path), on = S.slot === path; return `<button type="button" class="slot-c ${on ? 'on' : ''}" aria-pressed="${on}" data-act="slot:${path}"><b>${verb}</b><span class="mono">${d?.date ? date(away(d.date), 'es', { year: true }) : 'sin fecha'}</span></button>`; };
  const under = (i) => SLOTS.slice(i, i + 2).map(([p]) => live(`p:${p}`)).join('');
  const d = get(S.slot), [title, verb] = TITLES[S.mode];
  return wrap(title, `<div class="stack">${intro()}${field('title', 'Título', { hint: '¿Qué es?', limit: true })}<div class="stack tight"><p class="label">Plazo, cuándo se puede solicitar</p><div class="slots">${SLOTS.slice(0, 2).map(slot).join('')}</div>${under(0)}</div><div class="stack tight"><p class="label">Evento, cuándo se celebra</p><div class="slots">${SLOTS.slice(2).map(slot).join('')}</div>${under(2)}${live('p:parts')}</div>
    ${d?.date ? `<div class="chosen">${moment(S.slot, `${SLOTS.find(([p]) => p === S.slot)[1]}: escribir la fecha`).replace(live(`p:${S.slot}`), '')}${link('Quitar esta fecha', `clear:${S.slot}`)}</div>` : `<p class="m small">Toca en el calendario el día en que ${{ 'window.opens': 'abre', 'window.closes': 'cierra', 'event.starts': 'empieza', 'event.ends': 'termina' }[S.slot]}.</p>`}</div>${calendar(o, true)}
    <details class="rest" ${S.more ? 'open' : ''}><summary class="h3">Más datos: enlace, categoría, lugar y descripción</summary><div class="stack">${field('link', 'Enlace', { glyph: 'open', hint: 'https://' })}<div class="field"><span class="label">Categoría</span>${picks()}</div><div class="field"><span class="label">Modalidad</span><div>${tabs('mode', MODES, o.mode)}</div></div>${field('place', 'Lugar')}${field('text', 'Descripción', { rows: 4, limit: true })}</div></details>`,
    `${live('all')}<div class="row">${btn(verb, 'save', { cls: 'main' })}${btn('Cancelar', 'cancel')}</div>`);
}];
