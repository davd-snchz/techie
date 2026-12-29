// PROTOTYPE. The rules of the dates (Opportunity model and date rules, Feed rules, MCP contract).
const HOME = 'Europe/Madrid', AOE = 'Etc/GMT+12';
const ZONES = { [HOME]: 'Madrid (la tuya)', 'Atlantic/Canary': 'Canarias', 'Europe/London': 'Londres', 'America/New_York': 'Nueva York, Boston', 'America/Los_Angeles': 'Los Ángeles', 'America/Mexico_City': 'Ciudad de México', 'Asia/Tokyo': 'Tokio', [AOE]: 'Cualquier lugar del mundo (AoE)' };
const away = (day) => Math.round((Date.parse(`${day}T00:00Z`) - Date.parse(`${TODAY}T00:00Z`)) / 864e5);
/** The date and the time of the person, for a moment said in another zone. */
const here = (d) => {
  if (!d.time || d.zone === HOME) return d;
  const wall = (ms, zone) => new Date(ms).toLocaleString('sv', { timeZone: zone }).replace(' ', 'T'), asked = Date.parse(`${d.date}T${d.time}Z`);
  const [day, time] = wall(asked - (Date.parse(`${wall(asked, d.zone)}Z`) - asked), HOME).split('T');
  return { date: day, time: time.slice(0, 5), zone: HOME };
};
const dayOf = (d) => away(here(d).date);
const ready = (o) => (o.window || o.event) && (!o.window || o.window.closes.date) && (!o.event || o.event.starts.date);
/** As the templates understand it: days from today. */
const plain = (o) => ({ es: o.title, status: o.status, window: o.window && [o.window.opens.date ? dayOf(o.window.opens) : -1, dayOf(o.window.closes)], event: o.event && [dayOf(o.event.starts), dayOf(o.event.ends.date ? o.event.ends : o.event.starts)] });
const say = (d) => { const l = here(d), day = date(away(l.date), 'es', { year: true }); return l.time ? `${day}, ${l.time}` : day; };
const abroad = (d) => (d.time && d.zone !== HOME ? `${date(away(d.date), 'es', { weekday: false })}, ${d.time} en ${ZONES[d.zone]}` : '');
const nextYear = (day) => `${+day.slice(0, 4) + 1}${day.slice(4)}`;

/** `stop` prevents saving; the rest is only pointed out. `late` waits until the person tries to save. */
function problems(o, mode) {
  const out = [], add = (at, words, more = {}) => out.push({ at, words, ...more });
  if (!o.title.trim()) add('title', 'Ponle un título.', { stop: true, late: true });
  if (!o.window && !o.event) add('parts', 'Falta una fecha: añade el plazo, el evento o los dos.', { stop: true, late: true });
  if (o.window && !o.window.closes.date) add('window.closes', 'Falta el día en que cierra. Si cierra al llenarse, elige un día y explícalo en la descripción.', { stop: true, late: true });
  if (o.event && !o.event.starts.date) add('event.starts', 'Falta el día en que empieza.', { stop: true, late: true });
  const ms = (d) => d?.date && Date.parse(`${here(d).date}T${here(d).time || '12:00'}Z`), w = o.window, e = o.event;
  if (ms(w?.opens) > ms(w?.closes)) add('window.closes', 'Cierra antes de abrir. Revisa las dos fechas.', { stop: true });
  if (ms(e?.starts) > ms(e?.ends)) add('event.ends', 'Termina antes de empezar. Revisa las dos fechas.', { stop: true });
  if (o.link && !/^https?:\/\/[^\s.]+\.\S+$/.test(o.link)) add('link', 'El enlace tiene que empezar por http:// o https://.', { stop: true, late: true });
  if (out.some((p) => p.stop && !p.late) || !ready(o)) return out;
  const last = w ? 'window.closes' : e.ends.date ? 'event.ends' : 'event.starts', d = last.split('.').reduce((n, key) => n[key], o);
  if (dayOf(d) < 0 && o.status !== 'applied') {
    if (mode === 'publish') add(last, 'Ya pasó, y lo que ya pasó no se puede publicar.', { stop: true });
    else add(last, `Esta fecha ya pasó. Se guardará en «Lo que ya pasó».`, { fix: [`Es ${nextYear(d.date).slice(0, 4)}`, last, nextYear(d.date)] });
  }
  if (w && e && ms(w.closes) > ms(e.starts)) add('window.closes', 'El plazo cierra cuando el evento ya ha empezado. Puede ser, pero compruébalo.');
  if (dayOf(d) > 550) add(last, `Falta más de año y medio. ¿Seguro que es ${d.date.slice(0, 4)}?`);
  const twin = mode !== 'edit' && mode !== 'publish' && MINE.find((m) => m.title !== S.saved?.title && ((o.link && m.link === o.link) || (m.title.toLowerCase() === o.title.trim().toLowerCase() && ['window.closes', 'event.starts'].some((p) => { const [a, b] = p.split('.'); return m[a] && o[a] && m[a][b].date === o[a][b].date; }))));
  if (twin) add(twin.link === o.link ? 'link' : 'title', `Puede que ya la tengas: «${twin.title}»${twin.link === o.link ? ' tiene este mismo enlace' : ''}.`, { see: 'Verla' });
  if (mode === 'publish') { if (o.link) add('link', 'Ya hay una publicación con este enlace, de marcosv. Puedes votarla, o publicar la tuya igualmente.', { see: 'Verla' }); else add('link', 'Sin enlace, nadie podrá comprobar que es real.'); }
  return out;
}
