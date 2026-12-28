// Every view of Techie. Each one is responsive HTML: the same markup is drawn wide and on a phone.
import { galaxy, timeline } from '../lib/art.mjs';
import { star } from '../lib/shapes.mjs';
import { byId, byTimeLeft, categories, core, date, isAhead, sample } from '../lib/words.mjs';
import { crowd } from './crowd.mjs';

const mine = sample.opportunities;

export function views(k) {
  const { t, lang, mode, icon, button, main, only, field, tag, when, shape, count, place, category, small } = k;

  // Frame -------------------------------------------------------------
  const sections = [['timeline', 'Timeline', 'Timeline'], ['galaxy', 'Galaxy', 'Galaxia'], ['feed', 'Feed', 'Feed']];
  const top = (on) => `<header class="top">${k.logo(28)}<nav>${sections.map(([id, en, es]) => `<a href="#${id}" class="nav ${on === id ? 'on' : ''}">${t(en, es)}</a>`).join('')}</nav><span class="wide-only row">${main(t('Add', 'Añadir'), { glyph: 'add' })}${only('account', t('Account', 'Cuenta'), { variant: 'quiet' })}</span></header>`;
  const bar = (on) => {
    const link = ([id, en, es], cls = '') => `<a href="#${id}" class="${cls} ${on === id ? 'on' : ''}">${icon(id)}<span>${t(en, es)}</span></a>`;
    return `<nav class="bar">${link(sections[0])}${link(sections[1])}${link(['add', 'Add', 'Añadir'], 'add')}${link(sections[2])}${link(['account', 'Account', 'Cuenta'])}</nav>`;
  };
  const inside = (on, html, extra = '') => `${top(on)}<main class="body">${html}</main>${extra}${bar(on)}`;
  const outside = (html, action = button(t('Sign in', 'Entrar'))) =>
    `<header class="top">${k.logo(28)}<nav><a href="#feed" class="nav">Feed</a></nav><span class="row"><a href="#lang" class="nav">${t('ES', 'EN')}</a>${action}</span></header><main class="body">${html}</main>`;
  const layer = (behind, title, html) => `${behind}<div class="veil"></div><section class="layer" role="dialog" aria-label="${title}"><div class="row far" style="flex-wrap:nowrap"><h2 class="h2">${title}</h2>${only('discard', t('Close', 'Cerrar'), { variant: 'quiet' })}</div>${html}</section>`;
  const actions = (...buttons) => `<div class="row fill">${buttons.join('')}</div>`;
  const heading = (title, side = '') => `<div class="row far"><h1 class="h1">${title}</h1>${side}</div>`;
  const back = (id, label) => `<a href="#${id}" class="nav" style="gap:8px">${icon('back')}${label}</a>`;
  const column = (...parts) => `<div class="narrow stack wide">${parts.join('')}</div>`;

  // Priority 1 --------------------------------------------------------
  const filters = `<div class="row scroll">${k.chips([t('All', 'Todas'), t('Pending', 'Pendientes'), t('Applied', 'Solicitadas'), t('Category', 'Categoría')])}</div>`;
  /** Only one Opportunity speaks: the selected one, or the one with the least time left. */
  const timelineView = (items = mine, selected) => {
    const first = [...items].filter(isAhead).sort(byTimeLeft)[0], o = selected ? byId(selected) : first;
    const wide = timeline({ mode, lang, items, width: 1280, selected: o.id });
    const label = selected ? t('Selected', 'Seleccionada') : t('The least time left', 'La que menos tiempo tiene');
    const acts = `<div class="row fill">${main(t('Open website', 'Abrir web'), { glyph: 'open' })}${button(t('See details', 'Ver ficha'))}${selected ? only('discard', t('Let go', 'Soltar'), { variant: 'quiet' }) : ''}</div>`;
    return inside('timeline', `<div class="stack wide">${k.slab(k.about(o, label, acts), 'edge stay')}<div class="row far">${filters}<span class="wide-only row">${k.tabs([t('Weeks', 'Semanas'), t('Months', 'Meses')])}${button(t('Back to today', 'Volver a hoy'))}</span></div>
      <div class="wide-only bleed"><svg viewBox="0 0 ${wide.width} ${wide.height}">${wide.svg}</svg></div><div class="phone-only">${k.stem(items, o.id)}</div></div>`);
  };

  const steps = (selected) => `<div class="row" style="gap:4px">${only('previous', t('Previous', 'Anterior'))}${selected ? only('discard', t('Let go', 'Soltar')) : only('pause', t('Pause', 'Pausar'))}${only('next', t('Next', 'Siguiente'))}</div>`;
  /** `preview`: the information changes on its own every five seconds, because nothing is selected. */
  const galaxyView = ({ items = mine, id = 'languages', preview = true } = {}) => {
    const o = byId(id), ahead = items.filter(isAhead).sort(byTimeLeft), options = { mode, lang, items, selected: id, dim: !preview };
    const wide = galaxy({ ...options, reach: 455 }), phone = galaxy({ ...options, reach: 174, scale: false });
    const label = preview ? t(`Preview, ${ahead.indexOf(o) + 1} of ${ahead.length}`, `Vista previa, ${ahead.indexOf(o) + 1} de ${ahead.length}`) : t('Selected', 'Seleccionada');
    const say = `<div class="stack">${preview ? '<span class="pace" aria-hidden="true"></span>' : ''}${k.about(o, label)}<div class="row far fill">${steps(!preview)}${button(t('See details', 'Ver ficha'))}</div></div>`;
    return inside('galaxy', `<div class="sky wide-only"><svg width="1280" height="920" viewBox="0 0 1280 920"><g transform="translate(815 455)">${wide.svg}</g></svg></div>
      <div class="wide-only aside" style="position:absolute;left:32px;bottom:32px;width:330px">${say}</div>
      <div class="wide-only over">${button(t('See as a list', 'Ver como lista'), { glyph: 'timeline' })}</div>
      <div class="controls wide-only">${only('add', t('Zoom in', 'Acercar'))}${only('less', t('Zoom out', 'Alejar'))}${only('recentre', t('Back to the centre', 'Volver al centro'))}${only('options', t('Galaxy options', 'Opciones de la galaxia'))}</div>
      <div class="phone-only" style="margin:-14px -8px 0;position:relative"><div style="position:absolute;right:8px;top:14px">${only('options', t('Galaxy options', 'Opciones de la galaxia'))}</div><svg width="374" height="380" viewBox="-187 -190 374 380">${phone.svg}</svg></div><div class="phone-only sheet-up">${say}</div>`);
  };

  /** What the person can change in the Galaxy. The first time: night, all, two minutes, with lines and with preview. */
  const galaxyOptions = () => {
    const option = (label, control) => `<div class="field"><span class="label">${label}</span>${control}</div>`;
    const turn = (label, on) => `<div class="row far" style="flex-wrap:nowrap"><span class="label">${label}</span>${k.toggle(label, on)}</div>`;
    return layer(galaxyView(), t('Galaxy options', 'Opciones de la galaxia'), `${option(t('Colour', 'Color'), k.tabs([t('Black', 'Negro'), t('White', 'Blanco')]))}
      ${option(t('Show', 'Mostrar'), k.tabs([t('All', 'Todas'), t('Next 30', '30 próximas'), t('Next 8', '8 próximas')]))}
      ${option(t('Minutes per turn', 'Minutos por vuelta'), k.tabs(['2', '4', '10']))}
      ${turn(t('Lines', 'Líneas'), true)}${turn(t('Change the preview every 5 seconds', 'Cambiar la vista previa cada 5 segundos'), true)}`);
  };

  const dates = (o) => {
    const line = timeline({ mode, lang, items: [o], names: true, width: 760, last: Math.max(o.window?.[1] ?? 0, o.event?.[1] ?? 0) + 14 });
    return `<svg viewBox="0 0 ${line.width} ${line.height}" width="100%">${line.svg}</svg>`;
  };
  const text = t('Two days to build a project with open data from the city. Teams of two to five people. Beginners are welcome.', 'Dos días para crear un proyecto con datos abiertos de la ciudad. Equipos de dos a cinco personas. No hace falta experiencia.');
  const site = `<a href="#site" class="row" style="gap:6px">${icon('open')}hackathon.example</a>`;
  const facts = (o, extra = '') => `<ul class="facts"><li>${category(o)}</li><li>${place(o)}</li><li>${site}</li>${extra}</ul>`;
  const detail = (o) => inside('timeline', `<div class="stack wide">${back('timeline', 'Timeline')}<div class="split"><div class="stack wide"><div class="stack"><h1 class="h1">${o[lang]}</h1>${k.state(0)}</div><div class="row far" style="align-items:flex-end">${count(o, true)}<div class="mono">${t('Applications', 'Plazo')}: ${date(o.window[0], lang)} – ${date(o.window[1], lang)}<br>${t('Event', 'Evento')}: ${k.eventDates(o.event)}</div></div><div class="wide-only">${dates(o)}</div><p style="font-size:18px;max-width:60ch">${text}</p></div>
    <aside class="stack wide"><div class="stack">${main(t('Open website', 'Abrir web'), { glyph: 'open' })}${button(t('Edit', 'Editar'), { glyph: 'edit' })}${button(t('Duplicate', 'Duplicar'), { glyph: 'duplicate' })}${button(t('Publish in the Feed', 'Publicar en el Feed'), { glyph: 'feed' })}</div><hr class="rule">${facts(o, `<li>${small('ai', t('Created by your AI', 'Creada por tu IA'))}</li>`)}<hr class="rule">${button(t('Delete', 'Eliminar'), { glyph: 'remove', variant: 'quiet' })}</aside></div></div>`);

  const block = (title, on, note, html) => `<section class="panel stack"><div class="row far" style="flex-wrap:nowrap"><div><h2 class="h3">${title}</h2><p class="m" style="font-size:14px">${note}</p></div>${k.toggle(title, on)}</div>${on ? html : ''}</section>`;
  const day = (en, es, n, options) => field(t(en, es), { value: date(n, lang, { year: true }), glyph: 'date', mono: true, ...options });
  const picker = (on) => `<div class="field"><span class="label">${t('Category', 'Categoría')}</span>${k.picks(Object.entries(categories).map(([id, name]) => [id, name[lang]]), on)}</div>`;
  const where = `<div class="field"><span class="label">${t('Mode', 'Modalidad')}</span>${k.tabs([t('In person', 'Presencial'), t('Online', 'En línea'), t('Both', 'Ambas')])}</div>`;
  /** The same form creates, edits, duplicates, publishes and adds from the Feed. */
  const form = (o, failed) => `${field(t('Title', 'Título'), { value: o[lang], limit: 120 })}
      ${block(t('Applications', 'Plazo'), true, t('When you can apply', 'Cuándo se puede solicitar'), `<div class="pair">${day('Opens (optional)', 'Abre (opcional)', -12)}${day('Closes', 'Cierra', failed ? -20 : 1, failed && { error: t('It closes before it opens. Check the two dates.', 'Cierra antes de abrir. Revisa las dos fechas.') })}</div><div class="pair">${field(t('Closing time (optional)', 'Hora de cierre (opcional)'), { value: '23:59', mono: true })}${field(t('Time zone', 'Zona horaria'), { value: t('Madrid (yours)', 'Madrid (la tuya)') })}</div>`)}
      ${block(t('Event', 'Evento'), true, t('When it takes place', 'Cuándo se celebra'), `<div class="pair">${day('Starts', 'Empieza', 19)}${day('Ends (optional)', 'Termina (opcional)', 20)}</div>`)}
      ${picker(3)}${where}${field(t('Place', 'Lugar'), { value: o.place?.[lang] ?? '', glyph: 'place' })}${field(t('Link', 'Enlace'), { value: 'https://hackathon.example', glyph: 'open' })}${field(t('Description', 'Descripción'), { long: true, value: text, limit: 2000 })}`;
  const formView = (failed) => {
    const o = byId('hackathon');
    return inside('add', `<div class="stack wide">${heading(t('Add an Opportunity', 'Añadir una oportunidad'))}<div class="split"><form class="stack wide">${form(o, failed)}${failed ? k.notice('alert', t('It was not saved. Your text is still here.', 'No se ha guardado. Tu texto sigue aquí.')) : ''}${actions(main(t('Save', 'Guardar')), button(t('Cancel', 'Cancelar')))}</form>
      <aside class="stack"><p class="label">${t('How it will look', 'Así se verá')}</p><div class="panel stack">${shape(o, 260)}<h3 class="h3">${o[lang]}</h3>${when(o)}<p class="mono m">${t('Event', 'Evento')}: ${k.eventDates(o.event)}</p></div>${k.notice('date', t('Does it close when it is full? Choose a day and say so in the description.', '¿Cierra cuando se llene? Elige un día y explícalo en la descripción.'))}</aside></div></div>`);
  };

  const people = ['Lucía R.', 'marcosv', 'Irene Torres', 'hugo.p'];
  const post = (o, votes, i, own = 'add', { edited, unlinked } = {}) => {
    const act = own === 'added' ? `<a href="#mine" class="row h3" style="gap:8px;min-height:44px">${icon('applied')}${t('Already in your Timeline', 'Ya está en tu Timeline')}</a>` : own === 'mine' ? tag(t('Your Post', 'Tu publicación')) : button(t('Add', 'Añadir'), { glyph: 'add' });
    return `<li class="post">${k.vote(votes, own === 'added', own === 'mine' ? 'disabled' : '')}<div class="stack" style="gap:6px"><h2 class="h3">${o[lang]}</h2>${when(o)}${shape(o, 200)}<div class="row" style="gap:4px 16px">${category(o)}${place(o)}${unlinked ? small('unlinked', t('No link', 'Sin enlace')) : small('open', `${o.id}.example`)}</div><p class="m" style="font-size:14px">${people[i % 4]} · ${date(-i, lang, { weekday: false })}${edited ? ` · ${t('edited on', 'editada el')} ${date(0, lang, { weekday: false })}` : ''}</p></div><div class="do row">${act}${only('menu', t('More', 'Más'), { variant: 'quiet' })}</div></li>`;
  };
  const search = (value = '') => `<div class="stack">${field(t('Search', 'Buscar'), { hint: t('Title, description or place', 'Título, descripción o lugar'), glyph: 'search', value })}<div class="row far"><div class="row" style="gap:4px">${k.chips([t('Category', 'Categoría'), t('Mode', 'Modalidad')], value ? [0] : [])}</div>${k.tabs([t('Newest', 'Recientes'), t('Most voted', 'Más votadas')])}</div></div>`;
  const feedView = (signed = true, invite = '') => {
    const body = column(heading('Feed', signed ? main(t('Publish', 'Publicar'), { glyph: 'feed' }) : ''), invite, search(), `<ul>${post(byId('internship'), 24, 0)}${post(byId('grant'), 41, 1, signed ? 'added' : 'add')}${post(byId('jam'), 12, 2, signed ? 'mine' : 'add', { edited: true })}${post(byId('talk'), 3, 3, 'add', { unlinked: true })}</ul>`);
    return signed ? inside('feed', body) : outside(body);
  };
  const feedNothing = () => inside('feed', column(heading('Feed', main(t('Publish', 'Publicar'), { glyph: 'feed' })), search(t('ceramics', 'cerámica')), `<div class="empty"><h2 class="h2">${t('Nothing matches', 'Nada coincide')}</h2>${button(t('Clear filters', 'Quitar filtros'))}</div>`));

  // Priority 2 --------------------------------------------------------
  const rows = (list, act) => `<ul class="list">${list.map((o, i) => `<li><div><h2 class="h3">${o[lang]}</h2>${when(o)}</div>${act(o, i)}</li>`).join('')}</ul>`;
  const workshop = { en: 'Data workshop', es: 'Taller de datos', event: [-22, -21] };
  const pastView = () => inside('galaxy', column(back('galaxy', t('Galaxy', 'Galaxia')), heading(t('What has passed', 'Lo que ya pasó')), rows([byId('volunteer'), byId('fair'), workshop], (o) => (o.id === 'fair' ? button(t('Mark as applied', 'Marcar como solicitada')) : shape(o, 110))), `<p class="m">${t('Did you apply to one and its Event is still ahead? Mark it and it goes back to your Timeline.', '¿Solicitaste una y su evento aún no ha llegado? Márcala y volverá a tu Timeline.')}</p>`));
  const discardedView = () => inside('account', column(back('account', t('Account', 'Cuenta')), heading(t('Discarded', 'Descartadas')), rows([byId('contest'), { ...byId('exchange'), status: 'discarded' }], () => button(t('Recover', 'Recuperar'), { glyph: 'restore' }))));
  const myPosts = () => inside('feed', column(back('feed', 'Feed'), heading(t('My Posts', 'Mis publicaciones')), `<section class="stack"><h2 class="h2">${t('In the Feed', 'En el Feed')}</h2><ul class="list">${[[byId('jam'), 12], [byId('master'), 30]].map(([o, n]) => `<li><div><h3 class="h3">${o[lang]}</h3>${when(o)}<p class="m" style="font-size:14px">${n} ${t('Upvotes', 'votos')}</p></div>${only('menu', t('More', 'Más'), { variant: 'quiet' })}</li>`).join('')}</ul></section><section class="stack"><h2 class="h2">${t('Passed', 'Ya pasaron')}</h2><p class="m">${t('Only you see them. Correct the date and they return to the Feed.', 'Solo las ves tú. Corrige la fecha y volverán al Feed.')}</p>${rows([byId('volunteer')], () => button(t('Edit', 'Editar'), { glyph: 'edit' }))}</section>`));
  const chooseView = () => layer(feedView(), t('What do you want to publish?', '¿Qué quieres publicar?'), `<ul class="list">${[byId('hackathon'), byId('job'), byId('master')].map((o, i) => `<li><div><h3 class="h3">${o[lang]}</h3>${when(o)}</div>${i === 2 ? tag(t('Published', 'Publicada')) : button(t('Choose', 'Elegir'))}</li>`).join('')}</ul>${button(t('Create a new one', 'Crear una nueva'), { glyph: 'add' })}<p class="m" style="font-size:14px">${t('A new one is saved in your Timeline too.', 'Si creas una nueva, también se guarda en tu Timeline.')}</p>`);
  const publishView = () => inside('feed', `<div class="stack wide">${back('feed', 'Feed')}${heading(t('Publish in the Feed', 'Publicar en el Feed'))}${k.notice('feed', t('Anyone will be able to see it, with your Public Name. What you change here only changes the Post.', 'Podrá verla cualquiera, con tu nombre público. Lo que cambies aquí solo cambia la publicación.'))}<div class="split"><form class="stack wide">${form(byId('hackathon'))}${actions(main(t('Publish in the Feed', 'Publicar en el Feed')), button(t('Cancel', 'Cancelar')))}</form><aside class="stack"><p class="label">${t('There is already one with this link', 'Ya hay una con este enlace')}</p><div class="panel stack"><div class="row" style="flex-wrap:nowrap">${k.vote(9)}<div><h3 class="h3">${byId('hackathon')[lang]}</h3><p class="m" style="font-size:14px">marcosv</p></div></div><p>${t('Upvote it instead, or publish yours anyway.', 'Puedes votarla, o publicar la tuya igualmente.')}</p></div></aside></div></div>`);
  const addView = () => layer(feedView(), t('Add to your Timeline', 'Añadir a tu Timeline'), `<p class="m">${t('It is your own copy. Change what you need.', 'Es tu propia copia. Cambia lo que necesites.')}</p>${field(t('Title', 'Título'), { value: byId('internship')[lang], limit: 120 })}<div class="pair">${day('Opens', 'Abre', -5)}${day('Closes', 'Cierra', 6)}</div>${k.notice('copy', t('You already have one with this link.', 'Ya tienes una con este enlace.'), `<a href="#same">${t('See it', 'Verla')}</a>`)}${actions(main(t('Add', 'Añadir')), button(t('Cancel', 'Cancelar')))}`);
  const postView = (passed) => {
    const o = passed ? byId('volunteer') : byId('job');
    return outside(column(back('feed', 'Feed'), passed ? k.notice('date', t('This Post has passed. It is no longer in the Feed.', 'Esta publicación ya pasó. No está en el Feed.')) : '', `<div class="row" style="align-items:flex-start;flex-wrap:nowrap;gap:24px">${k.vote(17, false, passed ? 'disabled' : '')}<div class="stack tight"><h1 class="h1">${o[lang]}</h1><p class="m">marcosv · ${date(-2, lang, { weekday: false })}</p></div></div>`, passed ? '' : count(o, true), `<div>${when(o)}${shape(o, 320)}</div><p style="font-size:18px">${passed ? t('Help to welcome people and get the rooms ready.', 'Ayuda a recibir a la gente y a preparar las salas.') : t('Small team, first job welcome. You will work on the API and learn from two senior developers.', 'Equipo pequeño, vale como primer empleo. Trabajarás en la API y aprenderás de dos personas con experiencia.')}</p>${facts(o)}`, passed ? button(t('Report', 'Denunciar'), { glyph: 'report', variant: 'quiet' }) : actions(main(t('Add to my Timeline', 'Añadir a mi Timeline'), { glyph: 'add' }), button(t('Open website', 'Abrir web'), { glyph: 'open' }))));
  };
  const landing = () => {
    const items = core.filter((o) => o.id !== 'conference'), o = byId('hackathon'), wide = timeline({ mode, lang, items, width: 1280, selected: o.id });
    return outside(`<div class="stack wide"><div class="split" style="align-items:end"><h1 class="display" style="font-size:clamp(38px,6.2cqi,78px)">${t('What’s next, and how long you have.', 'Qué viene ahora y cuánto te queda.')}</h1><div class="stack"><p style="font-size:18px">${t('Scholarships, hackathons, jobs and courses on one line, in order of time. Never miss a closing date again.', 'Becas, hackathones, empleos y cursos en una sola línea, por orden de tiempo. Que no se te pase ningún plazo.')}</p>${actions(main(t('Create my Timeline', 'Crear mi Timeline')), button(t('See the Feed', 'Ver el Feed')))}</div></div>${k.slab(k.about(o, t('An example Timeline', 'Una Timeline de ejemplo')), 'edge')}<div class="wide-only bleed"><svg viewBox="0 0 ${wide.width} ${wide.height}">${wide.svg}</svg></div><div class="phone-only">${k.stem(items, o.id)}</div></div>`);
  };
  const plain = (...parts) => outside(`<div class="slim stack wide" style="padding-block:32px">${parts.join('')}</div>`, '');
  const you = `<strong>${t('you@example.com', 'tu@ejemplo.com')}</strong>`;
  const signIn = (full) => plain(`<h1 class="h1">${t('Sign in', 'Entrar')}</h1>`, full ? k.notice('alert', t('We cannot send codes right now. Sign in with Google, or try again tomorrow.', 'Ahora no podemos enviar códigos. Entra con Google o prueba mañana.')) : '', main(t('Continue with Google', 'Continuar con Google')), `<div class="row" style="flex-wrap:nowrap"><hr class="rule" style="flex:1"><span class="m">${t('or', 'o')}</span><hr class="rule" style="flex:1"></div>`, field(t('Email', 'Correo'), { hint: t('you@example.com', 'tu@ejemplo.com'), note: t('We send you a code. No password.', 'Te enviamos un código. Sin contraseña.'), state: full ? 'disabled' : '' }), button(t('Send code', 'Enviar código'), { state: full ? 'disabled' : '' }));
  const code = () => plain(`<h1 class="h1">${t('Enter the code', 'Escribe el código')}</h1><p>${t('We sent it to', 'Lo hemos enviado a')} ${you}. ${t('It works for 10 minutes.', 'Vale durante 10 minutos.')}</p>`, k.codes('4071'), k.problem(t('That code is not right. You have 2 tries left.', 'Ese código no es correcto. Te quedan 2 intentos.')), button(t('Send again in 0:42', 'Reenviar en 0:42'), { state: 'disabled' }), `<a href="#email">${t('Use another email', 'Usar otro correo')}</a>`);
  const first = () => plain(`<h1 class="h1">${t('What should we call you?', '¿Cómo te llamamos?')}</h1>`, field(t('Public Name', 'Nombre público'), { value: 'lucia', error: t('Someone already uses that name.', 'Ese nombre ya está en uso.') }), `<p class="m">${t('It is shown on what you publish. From 3 to 30 characters.', 'Se verá en lo que publiques. De 3 a 30 caracteres.')}</p>`, k.box(t('I am 14 or older', 'Tengo 14 años o más'), true), main(t('Create my account', 'Crear mi cuenta')));
  const connect = () => inside('account', column(heading(t('Connect your AI', 'Conecta tu IA')), `<p style="font-size:18px">${t('Send it a poster or a link and it adds the dates to your Timeline.', 'Pásale un cartel o un enlace y añadirá las fechas a tu Timeline.')}</p><div class="stack"><p class="label">${t('Techie address', 'Dirección de Techie')}</p><div class="address"><code>https://techie.example/mcp</code>${button(t('Copy', 'Copiar'), { glyph: 'copy' })}</div></div>`, k.tabs(['Claude', 'ChatGPT', t('Others', 'Otras')]), `<ol class="stack" style="padding-left:24px"><li>${t('Open the connectors in your settings.', 'Abre los conectores en tus ajustes.')}</li><li>${t('Add a new one and paste the address.', 'Añade uno nuevo y pega la dirección.')}</li><li>${t('Allow access to your Timeline.', 'Permite el acceso a tu Timeline.')}</li></ol><section><h2 class="h2" style="margin-bottom:16px">${t('Connected', 'Conectadas')}</h2><ul class="list"><li><div><h3 class="h3">Claude</h3><p class="mono m">${t('Since', 'Desde el')} ${date(-14, lang, { weekday: false })}</p></div>${button(t('Disconnect', 'Desconectar'))}</li></ul></section>`));
  const allow = () => plain(`<div class="row">${icon('ai')}<span class="h3">Claude</span><span class="m">→ Techie</span></div><h1 class="h1">${t('Let Claude use your Timeline?', '¿Dejar que Claude use tu Timeline?')}</h1><ul class="facts"><li>${icon('applied')}${t('It can create, read and edit', 'Podrá crear, leer y editar')}</li><li>${icon('discard')}${t('It cannot delete', 'No podrá eliminar')}</li><li>${icon('discard')}${t('It cannot publish in the Feed', 'No podrá publicar en el Feed')}</li></ul>`, actions(main(t('Allow', 'Permitir')), button(t('Cancel', 'Cancelar'))));

  // Priority 3 --------------------------------------------------------
  const line = (title, note, act) => `<li><div><span class="h3">${title}</span>${note ? `<p class="m" style="font-size:14px">${note}</p>` : ''}</div>${act}</li>`;
  const settings = () => inside('account', column(heading(t('Settings', 'Ajustes')), `<ul class="list">${line(t('Public Name', 'Nombre público'), 'Lucía R.', button(t('Change', 'Cambiar')))}${line(t('Email', 'Correo'), t('you@example.com', 'tu@ejemplo.com'), button(t('Change', 'Cambiar')))}${line('Google', t('Not linked. If you lose your email, you lose the account.', 'Sin vincular. Si pierdes el correo, pierdes la cuenta.'), button(t('Link', 'Vincular')))}${line(t('Language', 'Idioma'), '', k.tabs(['English', 'Español'], lang === 'es' ? 1 : 0))}${line(t('Theme', 'Tema'), '', k.tabs([t('Auto', 'Auto'), t('Day', 'Día'), t('Night', 'Noche')]))}</ul>`, `<section class="stack"><h2 class="h2">${t('Devices', 'Dispositivos')}</h2><ul class="list">${line(t('This phone', 'Este móvil'), 'Madrid', tag(t('Now', 'Ahora')))}${line(t('Computer', 'Ordenador'), t('3 days ago', 'Hace 3 días'), button(t('Sign out', 'Cerrar sesión')))}</ul></section>`, actions(button(t('Download my data', 'Descargar mis datos'), { glyph: 'download' }), button(t('Delete account', 'Borrar la cuenta'), { glyph: 'remove', variant: 'quiet' }))));
  const prove = () => plain(back('settings', t('Settings', 'Ajustes')), `<p class="mono m">${t('Step 1 of 2', 'Paso 1 de 2')}</p><h1 class="h1">${t('Confirm it is you', 'Confirma que eres tú')}</h1><p>${t('Before changing your email, enter the code that we sent to', 'Antes de cambiar el correo, escribe el código que hemos enviado a')} ${you}.</p>`, k.codes('90'), button(t('Use my Google account', 'Usar mi cuenta de Google')));
  const newEmail = () => plain(back('settings', t('Settings', 'Ajustes')), `<p class="mono m">${t('Step 2 of 2', 'Paso 2 de 2')}</p><h1 class="h1">${t('Your new email', 'Tu correo nuevo')}</h1>`, field(t('Email', 'Correo'), { hint: t('new@example.com', 'nuevo@ejemplo.com'), note: t('We send it a code. Your other sessions will be closed.', 'Le enviaremos un código. Tus otras sesiones se cerrarán.') }), main(t('Send code', 'Enviar código')));
  const choice = (label, on) => `<li><span>${label}</span>${on ? icon('applied') : '<span style="height:22px"></span>'}</li>`;
  const report = () => layer(feedView(), t('Report this Post', 'Denunciar publicación'), `<p class="m">${t('Its author will not know who reported it.', 'Su autor no sabrá quién la denuncia.')}</p><ul class="list">${choice('Spam')}${choice(t('Misleading or fraudulent', 'Engañosa o fraudulenta'), true)}${choice(t('Offensive', 'Ofensiva'))}${choice(t('Other', 'Otro'))}</ul>${field(t('Anything else? (optional)', '¿Algo más? (opcional)'), { long: true })}${actions(main(t('Report', 'Denunciar')), button(t('Cancel', 'Cancelar')))}`);
  const administration = () => inside('account', column(heading(t('Reports', 'Denuncias'), tag(t('2 to review', '2 por revisar'), true)), ...[[t('Win money from home', 'Gana dinero desde casa'), t('Misleading or fraudulent', 'Engañosa o fraudulenta'), 5], [t('Course with a discount', 'Curso con descuento'), 'Spam', 2]].map(([title, reason, n]) => `<section class="panel stack"><div><h2 class="h3">${title}</h2><p class="mono m">${reason} · ${n} ${t('reports', 'denuncias')}</p></div>${actions(button(t('Delete Post', 'Eliminar publicación'), { glyph: 'remove' }), button(t('Block account', 'Bloquear cuenta'), { glyph: 'block' }), button(t('Dismiss', 'Descartar denuncia'), { variant: 'quiet' }))}</section>`)));
  const blocked = () => inside('feed', column(k.notice('block', t('Your account is blocked. You can keep using your Timeline and delete your Posts, but not publish, upvote or report.', 'Tu cuenta está bloqueada. Puedes seguir usando tu Timeline y eliminar tus publicaciones, pero no publicar, votar ni denunciar.')), k.notice('remove', t('We deleted your Post “Win money from home”. Reason: misleading.', 'Hemos eliminado tu publicación «Gana dinero desde casa». Motivo: engañosa.'), `<button type="button" style="text-decoration:underline;min-height:44px">${t('Understood', 'Entendido')}</button>`), heading('Feed', main(t('Publish', 'Publicar'), { glyph: 'feed', state: 'disabled' })), `<ul>${post(byId('internship'), 24, 0).replace('class="btn vote', 'disabled class="btn vote is-disabled')}</ul>`));
  const letter = (title, html, end) => `<div class="slim stack" style="padding:24px 0;border-bottom:1px solid var(--line)">${k.logo(24)}<h1 class="h2">${title}</h1>${html}<p class="m">${end}</p></div>`;
  const emails = () => `<main class="body">${letter(t('Your code to sign in', 'Tu código para entrar'), k.slab('<span class="display" style="font-size:52px;letter-spacing:.06em">407 182</span>'), t('It works for 10 minutes. If you did not ask for it, ignore this email.', 'Vale durante 10 minutos. Si no lo has pedido, ignora este correo.'))}${letter(t('Your email has changed', 'Tu correo ha cambiado'), `<p>${t('Your account now uses another address. Was it not you?', 'Tu cuenta usa ahora otra dirección. ¿No has sido tú?')}</p>`, t('Write to us and we will look into it.', 'Escríbenos y lo miramos.'))}${letter(t('Your account will be deleted in 30 days', 'Tu cuenta se borrará en 30 días'), `<p>${t('You have not used it for almost two years. Sign in to keep it.', 'Llevas casi dos años sin usarla. Entra para conservarla.')}</p>${main(t('Keep my account', 'Conservar mi cuenta'))}`, t('If you do nothing, everything in it is deleted.', 'Si no haces nada, se borrará todo lo que contiene.'))}${letter(t('2 reports to review', '2 denuncias por revisar'), button(t('See reports', 'Ver denuncias')), t('One summary a day, only if there are any pending.', 'Un resumen al día, solo si queda alguna pendiente.'))}</main>`;
  const lost = (gone) => outside(`<div class="empty" style="padding-block:56px"><svg width="240" height="80" viewBox="0 35 240 80" aria-hidden="true"><path d="M0 70L170 75L0 84Z" fill="var(--text)"/>${star(206, 75, 34, 'fill="none" stroke="var(--text)" stroke-width="1.5"', { waist: 0.16 })}</svg><h1 class="h1">${gone ? t('This Post no longer exists', 'Esta publicación ya no existe') : t('There is nothing at this address', 'En esta dirección no hay nada')}</h1><p class="m">${gone ? t('Its author deleted it, or it was removed.', 'La eliminó su autor o se retiró.') : t('Check that the link is complete.', 'Comprueba que el enlace esté completo.')}</p>${actions(main(gone ? t('See the Feed', 'Ver el Feed') : t('Go to the start', 'Ir al inicio')))}</div>`);
  const legal = () => outside(`<article class="narrow stack wide">${heading(t('Privacy', 'Privacidad'))}<p class="mono m">${t('Text still to be written', 'Texto pendiente de redactar')}</p>${[t('What we keep', 'Qué guardamos'), t('Who can see it', 'Quién puede verlo'), t('How to delete it', 'Cómo borrarlo')].map((h) => `<section class="stack"><h2 class="h2">${h}</h2>${[100, 92, 64].map((w) => `<span style="display:block;height:10px;width:${w}%;background:var(--line)"></span>`).join('')}</section>`).join('')}</article>`);

  // States ------------------------------------------------------------
  const blank = (on, title, words, buttons, drawing) => inside(on, `<div class="empty" style="padding-block:40px">${drawing}<h1 class="h2">${title}</h1><p class="m" style="max-width:42ch">${words}</p>${actions(...buttons)}</div>`);
  const bare = `<svg width="300" height="90" viewBox="0 0 300 90" aria-hidden="true"><path d="M0 41L300 45L0 50Z" fill="var(--text)"/>${star(60, 45, 40, 'fill="var(--text)" stroke="var(--bg)" stroke-width="8" paint-order="stroke"', { waist: 0.16, minor: 0.5 })}</svg>`;
  const emptyTimeline = () => blank('timeline', t('There is nothing here yet', 'Aquí no hay nada todavía'), t('Add the first thing you do not want to miss.', 'Añade lo primero que no quieras que se te pase.'), [main(t('Add', 'Añadir'), { glyph: 'add' }), button(t('See the Feed', 'Ver el Feed')), button(t('Connect my AI', 'Conectar mi IA'))], bare);
  const emptyGalaxy = () => blank('galaxy', t('Your Galaxy is empty', 'Tu galaxia está vacía'), t('Each date you add is a Star around this centre.', 'Cada fecha que añadas será una estrella alrededor de este centro.'), [main(t('Add', 'Añadir'), { glyph: 'add' })], `<svg width="300" height="300" viewBox="-300 -300 600 600">${galaxy({ mode, lang, items: [], reach: 280, scale: false }).svg}</svg>`);
  const loading = () => inside('timeline', `<div class="stack wide" aria-busy="true"><span class="row h3">${icon('loading', 'spin')}${t('Loading your dates', 'Cargando tus fechas')}</span>${bare}${[70, 45, 88, 56].map((w) => `<span class="skeleton" style="width:${w}%"></span>`).join('')}</div>`);
  const failed = () => blank('timeline', t('Your dates could not be loaded', 'No se han podido cargar tus fechas'), t('They are safe. Check your connection and try again.', 'Están a salvo. Revisa tu conexión y prueba otra vez.'), [main(t('Try again', 'Reintentar'))], icon('offline').replace('class="icon ', 'style="width:72px;height:72px" class="icon '));

  const many = [...mine, ...crowd(27)], tall = [992, 844];
  /** `size`: the least height, wide and on a phone. `night` views are drawn at night first. */
  const v = (id, en, es, group, render, options = {}) => ({ id, name: t(en, es), group, render, ...options });
  return [
    v('timeline', 'Timeline, as it opens', 'Timeline, al abrirla', 1, () => timelineView()),
    v('timeline-selected', 'Timeline, with another one selected', 'Timeline, con otra seleccionada', 1, () => timelineView(mine, 'job')),
    v('timeline-many', 'Timeline with 40', 'Timeline con 40', 1, () => timelineView(many)),
    v('galaxy', 'Galaxy, in preview (changes every 5 s)', 'Galaxia, en vista previa (cambia cada 5 s)', 1, () => galaxyView(), { night: true, size: tall }),
    v('galaxy-selected', 'Galaxy, with one selected', 'Galaxia, con una seleccionada', 1, () => galaxyView({ id: 'hackathon', preview: false }), { night: true, size: tall }),
    v('galaxy-options', 'Options of the Galaxy', 'Opciones de la galaxia', 1, galaxyOptions, { night: true, size: tall }),
    v('galaxy-many', 'Galaxy with 40', 'Galaxia con 40', 1, () => galaxyView({ items: many, id: 'grant' }), { night: true, size: tall }),
    v('detail', 'Opportunity details', 'Ficha de la oportunidad', 1, () => detail(byId('hackathon'))),
    v('form', 'Add or edit', 'Añadir o editar', 1, () => formView()),
    v('form-error', 'Add, with an error', 'Añadir, con un error', 1, () => formView(true)),
    v('feed', 'Feed', 'Feed', 1, () => feedView()),
    v('past', 'What has passed', 'Lo que ya pasó', 2, pastView, { night: true }),
    v('discarded', 'Discarded', 'Descartadas', 2, discardedView),
    v('choose', 'Choose what to publish', 'Elegir qué publicar', 2, chooseView),
    v('publish', 'Publish in the Feed', 'Publicar en el Feed', 2, publishView),
    v('my-posts', 'My Posts', 'Mis publicaciones', 2, myPosts),
    v('add', 'Add from the Feed', 'Añadir desde el Feed', 2, addView),
    v('post', 'A Post', 'Página de una publicación', 2, () => postView()),
    v('post-passed', 'A Post that has passed', 'Publicación que ya pasó', 2, () => postView(true)),
    v('feed-out', 'Feed without an account', 'Feed sin cuenta', 2, () => feedView(false, k.notice('account', t('Sign in to add it to your Timeline. You will come back to where you were.', 'Entra para añadirla a tu Timeline. Volverás a donde estabas.'), main(t('Sign in', 'Entrar'))))),
    v('landing', 'Start page', 'Portada sin cuenta', 2, landing),
    v('sign-in', 'Sign in', 'Entrar', 2, () => signIn()),
    v('sign-in-full', 'Sign in, with no codes left today', 'Entrar, sin códigos por hoy', 2, () => signIn(true)),
    v('code', 'Enter the code', 'Escribir el código', 2, code),
    v('first', 'First visit', 'Primer acceso', 2, first),
    v('connect', 'Connect your AI', 'Conectar tu IA', 2, connect),
    v('allow', 'Allow an AI', 'Autorizar una IA', 2, allow),
    v('settings', 'Settings', 'Ajustes y cuenta', 3, settings),
    v('prove', 'Confirm it is you', 'Confirmar que eres tú', 3, prove),
    v('new-email', 'Change email', 'Cambiar el correo', 3, newEmail),
    v('report', 'Report a Post', 'Denunciar', 3, report),
    v('administration', 'Administration', 'Administración', 3, administration),
    v('blocked', 'Notices: blocked account and deleted Post', 'Avisos: cuenta bloqueada y publicación eliminada', 3, blocked),
    v('emails', 'Emails', 'Correos', 3, emails, { size: [420, 420] }),
    v('gone', 'Deleted Post', 'Publicación eliminada', 3, () => lost(true)),
    v('lost', 'Not found', 'Página no encontrada', 3, () => lost()),
    v('legal', 'Privacy', 'Privacidad', 3, legal),
    v('timeline-empty', 'Empty Timeline', 'Timeline vacía', 4, emptyTimeline),
    v('galaxy-empty', 'Empty Galaxy', 'Galaxia vacía', 4, emptyGalaxy, { night: true }),
    v('discarded-empty', 'Nothing discarded', 'Sin descartadas', 4, () => blank('account', t('You have not discarded anything', 'No has descartado nada'), t('What you discard waits here, in case you change your mind.', 'Lo que descartes espera aquí, por si cambias de idea.'), [button(t('Back to the Timeline', 'Volver a la Timeline'))], icon('discard').replace('class="icon ', 'style="width:56px;height:56px" class="icon '))),
    v('my-posts-empty', 'No Posts of your own', 'Sin publicaciones propias', 4, () => blank('feed', t('You have not published anything yet', 'Aún no has publicado nada'), t('Share one of your Opportunities so that others can add it.', 'Comparte una de tus oportunidades para que otras personas la añadan.'), [main(t('Publish', 'Publicar'), { glyph: 'feed' })], icon('feed').replace('class="icon ', 'style="width:56px;height:56px" class="icon '))),
    v('feed-nothing', 'Search without results', 'Búsqueda sin resultados', 4, feedNothing),
    v('timeline-loading', 'Loading', 'Cargando', 4, loading),
    v('timeline-failed', 'It could not load', 'No se ha podido cargar', 4, failed),
  ];
}
