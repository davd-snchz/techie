// PROTOTYPE. B: one sheet beside the Timeline. No form: each piece is edited where it is read, and saved at once.
const isNew = () => S.mode !== 'view';
const spot = (id, shown, editor, empty) => {
  if (S.spot === id) return `<div class="spot open">${editor()}${`<div class="row">${btn('Listo', 'spot:')}${id === 'window' || id === 'event' ? btn(id === 'window' ? 'Quitar plazo' : 'Quitar evento', `drop:${id}`, { glyph: 'remove', cls: 'quiet' }) : ''}</div>`}</div>`;
  return shown ? `<button type="button" class="spot" data-act="spot:${id}"><span>${shown}</span>${icon('edit')}</button>` : `<button type="button" class="spot slot" data-act="spot:${id}">${icon('add')}<span>${empty}</span></button>`;
};
VIEWS.B = ['Ficha viva', () => {
  const o = S.draft, behind = `<div class="screen day tall">${BEHIND[['post', 'publish'].includes(S.mode) ? 'feed' : 'timeline']}</div>`;
  if (S.mode === 'closed') return behind;
  const part = (id) => { const list = o[id] && dates({ ...o, window: id === 'window' && o.window?.closes.date ? o.window : null, event: id === 'event' && o.event?.starts.date ? o.event : null }); return list?.length ? `<b class="h3">${id === 'window' ? 'Plazo' : 'Evento'}</b>${list.map((d) => `<span class="line"><i>${d.verb}</i><span class="mono ${id === 'window' && d.verb === 'Cierra' && urgent(o) ? 'u' : ''}">${d.words}${d.source ? `<br><span class="m">${d.source}</span>` : ''}</span></span>`).join('')}` : ''; };
  const verbs = { pending: [btn('Ya la solicité', 'set:status:applied', { glyph: 'applied' }), btn('Descartar', 'set:status:discarded', { glyph: 'discard', cls: 'quiet' })], applied: [btn('No la solicité', 'set:status:pending', { glyph: 'restore' }), btn('Descartar', 'set:status:discarded', { glyph: 'discard', cls: 'quiet' })], discarded: [btn('Recuperar', 'set:status:pending', { glyph: 'restore' })] }[o.status];
  return `${behind}<section class="drawer" role="dialog" aria-label="Ficha"><div class="cq"><div class="row far bar-top">${isNew() ? `<span class="h3">${TITLES[S.mode]?.[0]}</span>` : `<span class="tag"><span>${STATUS.find(([id]) => id === o.status)[1]}</span></span>`}<span class="row" style="gap:0">${isNew() ? '' : `${btn('Duplicar', 'duplicate', { glyph: 'duplicate', only: true, cls: 'quiet' })}${btn('Eliminar', 'delete', { glyph: 'remove', only: true, cls: 'quiet' })}`}${btn('Cerrar', 'close', { glyph: 'discard', only: true, cls: 'quiet' })}</span></div>
  <div class="stack scroller">${intro()}${live('count')}
    ${S.spot === 'title' || (isNew() && !o.title) || S.keep ? field('title', 'Título', { hint: '¿Qué es?', limit: true }) : `${spot('title', `<span class="h2">${esc(o.title)}</span>`)}${live('p:title')}`}
    ${isNew() ? '' : didApply(o)}${live('p:parts')}
    ${spot('window', part('window'), () => `<h3 class="h3">Plazo</h3><div class="pair">${moment('window.closes', 'Cierra')}${moment('window.opens', 'Abre (opcional)')}</div>`, 'Plazo: cuándo se puede solicitar')}${S.spot === 'window' ? '' : live('p:window.closes')}
    ${spot('event', part('event'), () => `<h3 class="h3">Evento</h3><div class="pair">${moment('event.starts', 'Empieza')}${moment('event.ends', 'Termina (opcional)')}</div>`, 'Evento: cuándo se celebra')}${S.spot === 'event' ? '' : live('p:event.starts') + live('p:event.ends')}
    ${spot('link', o.link && `${icon('open')} ${esc(host(o))}`, () => field('link', 'Enlace', { hint: 'https://' }), 'Enlace')}${S.spot === 'link' ? '' : live('p:link')}
    ${spot('category', o.category && `${icon(o.category)} ${categories[o.category]?.es}`, picks, 'Categoría')}
    ${spot('place', (o.mode || o.place) && `${icon('place')} ${place(o)}`, () => `${tabs('mode', MODES, o.mode)}${field('place', 'Lugar')}`, 'Lugar o modalidad')}
    ${spot('text', o.text && `<span class="text">${esc(o.text)}</span>`, () => field('text', 'Descripción', { rows: 8, limit: true }), 'Descripción')}
    ${!isNew() && o.origin ? `<ul class="facts m small"><li>${icon(o.origin.icon)}${o.origin.words}</li></ul>` : ''}${isNew() ? '' : `<div>${share(o, { cls: 'flush' })}</div>`}</div>
  <div class="row foot">${isNew() ? `${btn(TITLES[S.mode][1], 'save', { cls: 'main' })}${btn('Cancelar', 'cancel')}` : `${o.link ? btn('Abrir web', 'note:Abriría la web.', { glyph: 'open', cls: 'main' }) : ''}${verbs.join('')}`}</div></div></section>`;
}];
