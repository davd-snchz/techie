// The sheet of elements: every one with its states, on one surface.
import { closing } from '../lib/art.mjs';
import { date, sample, situation } from '../lib/words.mjs';
import { iconNames } from './icons.mjs';

const SITUATIONS = [
  ['unopened', 'grant', 'Not open yet', 'Aún no ha abierto'],
  ['open', 'job', 'Open', 'Plazo abierto'],
  ['closing', 'internship', 'Last week', 'Última semana'],
  ['closing', 'languages', 'Closes today', 'Cierra hoy'],
  ['applied', 'conference', 'Applied, Event ahead', 'Solicitada, con evento'],
  ['applied', 'lab', 'Applied, no Event', 'Solicitada, sin evento'],
  ['closed', 'fair', 'Closed, Event ahead', 'Plazo cerrado, evento por llegar'],
  ['event', 'single', 'Event only', 'Solo evento'],
  ['event', 'talk', 'Event this week', 'Evento esta semana'],
  ['event', 'jam', 'Event of several days', 'Evento de varios días'],
  ['running', 'marathon', 'Under way', 'En curso'],
  ['discarded', 'contest', 'Discarded', 'Descartada'],
  ['passed', 'volunteer', 'Passed', 'Ya pasó'],
  ['vague', 'autumn', 'No exact date', 'Sin fecha exacta'],
];
const single = { id: 'single', en: 'Open source day', es: 'Día del software libre', event: [26, 26] };

export function elements(k) {
  const { t, lang, icon, button, main, only, field } = k;
  const get = (id) => (id === 'single' ? single : sample.opportunities.find((o) => o.id === id));
  const cell = (name, html) => `<div class="cell"><p class="cap">${name}</p>${html}</div>`;
  const states = [['', 'Rest', 'Reposo'], ['hover', 'Hover', 'Encima'], ['focus', 'Focus', 'Foco'], ['pressed', 'Pressed', 'Pulsado'], ['loading', 'Loading', 'Cargando'], ['disabled', 'Disabled', 'Desactivado']];
  const across = (draw) => `<div class="cells">${states.map(([state, en, es]) => cell(t(en, es), draw(state))).join('')}</div>`;
  const starOf = (n) => `<svg width="96" height="96" viewBox="-48 -48 96 96">${closing(0, 0, n, k.c)}</svg>`;
  const january = [...Array(4).fill(''), ...Array.from({ length: 31 }, (_, i) => i + 1)];

  return [
    { id: 'situations', name: t('How an Opportunity looks', 'Cómo se ve una oportunidad'), note: t('Fourteen situations. Shape says it first, red only confirms the last week.', 'Catorce situaciones. La forma lo dice primero; el rojo solo confirma la última semana.'), html: `<div class="cells big">${SITUATIONS.map(([kind, id, en, es]) => {
      const o = get(id);
      if (situation(o) !== kind) throw new Error(`${id} should be ${kind}, and it is ${situation(o)}`);
      return cell(t(en, es), `${k.shape(o, 200)}<h3 class="h3" ${kind === 'discarded' ? 'style="text-decoration:line-through;color:var(--muted)"' : ''}>${o[lang]}</h3>${k.when(o)}`);
    }).join('')}</div>` },
    { id: 'buttons', name: t('Buttons', 'Botones'), note: t('Slanted ends, like the blades. Never red, not even to delete.', 'Extremos inclinados, como los filos. Nunca rojos, ni para eliminar.'), html: across((state) => main(t('Save', 'Guardar'), { state })) + across((state) => button(t('Edit', 'Editar'), { state, glyph: 'edit' })) + across((state) => only('pause', t('Pause', 'Pausar'), { state })) + `<div class="cells">${cell(t('Upvote', 'Votar'), k.vote(24))}${cell(t('Voted', 'Votada'), k.vote(25, true))}${cell(t('Your own Post', 'Publicación propia'), k.vote(12, false, 'disabled'))}${cell(t('Quiet', 'Discreto'), button(t('Delete', 'Eliminar'), { glyph: 'remove', variant: 'quiet' }))}</div>` },
    { id: 'fields', name: t('Fields', 'Campos'), note: t('An error is a heavy edge, an icon and a sentence that says how to fix it.', 'Un error es un borde grueso, un icono y una frase que dice cómo arreglarlo.'), html: `<div class="cells wide">${cell(t('Empty', 'Vacío'), field(t('Title', 'Título'), { hint: t('City hackathon', 'Hackathon de la ciudad') }))}${cell(t('Focus', 'Foco'), field(t('Title', 'Título'), { value: t('City hack', 'Hackathon de la'), state: 'focus' }))}${cell(t('Filled', 'Relleno'), field(t('Closes', 'Cierra'), { value: date(27, lang, { year: true }), glyph: 'date', mono: true }))}${cell('Error', field(t('Link', 'Enlace'), { value: 'hackathon', glyph: 'open', error: t('It needs to start with https://', 'Tiene que empezar por https://') }))}${cell(t('Disabled', 'Desactivado'), field(t('Time zone', 'Zona horaria'), { value: 'Madrid', state: 'disabled' }))}${cell(t('Long text', 'Texto largo'), field(t('Description', 'Descripción'), { long: true, hint: t('What you want to remember', 'Lo que quieras recordar') }))}${cell(t('Code', 'Código'), k.codes('407'))}${cell(t('Date', 'Fecha'), `<div class="panel" style="padding:12px"><p class="h3" style="margin-bottom:8px">${t('January 2027', 'Enero de 2027')}</p><div class="month">${t('MTWTFSS', 'LMXJVSD').split('').map((d) => `<span class="m">${d}</span>`).join('')}${january.map((d) => `<span class="${d === 24 ? 'on' : d >= 9 && d < 24 ? 'in' : ''}">${d}</span>`).join('')}</div></div>`)}</div>` },
    { id: 'choices', name: t('Choices', 'Selección'), html: `<div class="cells wide">${cell(t('State', 'Estado'), k.state(1))}${cell(t('Order', 'Orden'), k.tabs([t('Newest', 'Recientes'), t('Most voted', 'Más votadas')]))}${cell(t('Filters', 'Filtros'), `<div class="row" style="gap:4px">${k.chips([t('All', 'Todas'), t('Open now', 'Plazo abierto'), t('Applied', 'Solicitadas')], [1])}</div>`)}${cell(t('Switch', 'Interruptor'), `<div class="row">${k.toggle('on', true)}${k.toggle('off', false)}</div>`)}${cell(t('Tags', 'Etiquetas'), `<div class="row">${k.tag(t('grant', 'beca'))}${k.tag(t('job', 'empleo'))}${k.tag(t('TODAY', 'HOY'), true)}</div>`)}</div>` },
    { id: 'time', name: t('Time', 'Tiempo'), note: t('A number always goes with its verb. A Star gains size and points as its date gets closer.', 'Un número siempre va con su verbo. Una estrella gana tamaño y puntas cuando su fecha se acerca.'), html: `<div class="cells roomy">${['internship', 'grant', 'talk', 'marathon', 'languages'].map((id) => cell(get(id)[lang], k.count(get(id)))).join('')}</div><div class="cells">${[[60, t('60 days', '60 días')], [20, t('20 days', '20 días')], [5, t('5 days', '5 días')], [1, t('Tomorrow', 'Mañana')]].map(([n, name]) => cell(name, starOf(n))).join('')}</div>` },
    { id: 'containers', name: t('Containers and messages', 'Contenedores y avisos'), html: `<div class="cells wide">${cell(t('Menu', 'Menú'), `<div class="menu"><button type="button">${icon('edit')}${t('Edit', 'Editar')}</button><button type="button" class="is-hover">${icon('copy')}${t('Copy link', 'Copiar enlace')}</button><button type="button">${icon('report')}${t('Report', 'Denunciar')}</button></div>`)}${cell(t('Confirm', 'Confirmación'), `<div class="panel stack" style="border:1.5px solid var(--text)"><h3 class="h3">${t('Delete “Drone contest”?', '¿Eliminar «Concurso de drones»?')}</h3><p class="m">${t('It leaves your Timeline for good.', 'Saldrá de tu Timeline para siempre.')}</p><div class="row">${main(t('Delete', 'Eliminar'), { glyph: 'remove' })}${button(t('Cancel', 'Cancelar'))}</div></div>`)}${cell(t('Message with undo', 'Mensaje con deshacer'), k.toast(t('Marked as applied', 'Marcada como solicitada'), t('Undo', 'Deshacer')))}${cell(t('Notice', 'Aviso'), k.notice('offline', t('No connection. You are seeing the last saved copy.', 'Sin conexión. Ves la última copia guardada.')))}${cell(t('Tooltip', 'Ayuda breve'), `<span class="tip">${t('Back to the centre', 'Volver al centro')}</span>`)}${cell(t('Loading', 'Carga'), `<div class="stack"><span class="skeleton"></span><span class="skeleton" style="width:60%"></span></div>`)}</div>` },
    { id: 'icons', name: t('Icons', 'Iconos'), note: t('Cut with points, filled, 24 px.', 'Cortados en punta, macizos, de 24 px.'), html: `<div class="glyphs">${iconNames.map((n) => `<span title="${n}">${icon(n)}</span>`).join('')}</div>` },
  ];
}
