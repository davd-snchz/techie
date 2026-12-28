// Every view of Techie. Each one is responsive HTML: the same markup is drawn wide and on a phone.
import { galaxy, timeline } from '../lib/art.mjs';
import { byId, core, date, situation } from '../lib/words.mjs';
import { star } from '../lib/shapes.mjs';

const active = [...core, ...['languages', 'talk', 'fair', 'autumn'].map(byId)];

export function views(k) {
  const { t, lang, mode, icon, button, main, only, field, tag, when, shape, count, place } = k;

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

  // Priority 1 --------------------------------------------------------
  const next = (o) => k.slab(`<div class="next">${count(o, true)}<div class="stack tight"><p class="m">${t('Up next', 'Lo siguiente')}</p><h2 class="h2">${o[lang]}</h2><p class="mono">${o.window[1] ? k.exact(o) : t('Today, Mon 28 Dec, 23:59', 'Hoy, lun 28 dic, 23:59')}</p></div>${actions(main(t('Open website', 'Abrir web'), { glyph: 'open' }), button(t('Mark as applied', 'Marcar como solicitada')))}</div>`, 'edge');
  const filters = `<div class="row scroll">${k.chips([t('All', 'Todas'), t('Open now', 'Plazo abierto'), t('Applied', 'Solicitadas'), t('Discarded', 'Descartadas'), t('Tags', 'Etiquetas')])}</div>`;
  const timelineView = () => {
    const wide = timeline({ mode, lang, items: active, width: 1280 });
    return inside('timeline', `<div class="stack wide">${next(byId('languages'))}<div class="row far">${filters}<span class="wide-only row">${k.tabs([t('Weeks', 'Semanas'), t('Months', 'Meses')])}${button(t('Back to today', 'Volver a hoy'))}</span></div>
      <div class="wide-only bleed"><svg viewBox="0 0 ${wide.width} ${wide.height}">${wide.svg}</svg></div>
      <div class="wide-only row far" style="border-top:1px solid var(--line);padding-top:16px"><span class="row"><strong class="h3">${t('No exact date', 'Sin fecha exacta')}</strong>${shape(byId('autumn'), 110)}<span>${byId('autumn')[lang]}, <span class="mono m">${byId('autumn').vague[lang]}</span></span></span><a href="#past">${t('What has passed', 'Lo que ya pasó')}</a></div>
      <div class="phone-only">${k.stem(active.filter((o) => o.id !== 'languages'))}<p style="padding:24px 0 0 58px"><a href="#past">${t('What has passed', 'Lo que ya pasó')}</a></p></div></div>`);
  };

  const snippet = (o) => `<article class="snippet"><div class="row far" style="flex-wrap:nowrap;align-items:flex-start"><h2 class="h3">${o[lang]}</h2>${tag(o.status === 'applied' ? t('Applied', 'Solicitada') : t('Pending', 'Pendiente'))}</div>${when(o)}${o.event ? `<p class="mono m">${t('Event', 'Evento')}: ${k.eventDates(o.event)}</p>` : ''}${place(o)}${button(t('See details', 'Ver ficha'))}</article>`;
  const sky = (w, h, options, cx = w / 2, cy = h / 2) => {
    const g = galaxy({ mode, lang, ...options });
    return { svg: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g transform="translate(${cx} ${cy})">${g.svg}</g></svg>`, at: (id) => [cx + g.points[id][0], cy + g.points[id][1]] };
  };
  const near = (o) => situation(o) === 'closing' || (o.event && o.event[0] <= 7) || ['job', 'grant', 'master', 'conference'].includes(o.id);
  const controls = `<div class="controls">${only('add', t('Zoom in', 'Acercar'))}${only('less', t('Zoom out', 'Alejar'))}${only('recentre', t('Back to the centre', 'Volver al centro'))}${only('pause', t('Pause', 'Pausar'))}</div>`;
  const list = `<div class="over row far" style="align-items:flex-start"><h1 class="h2 wide-only">${t('Galaxy', 'Galaxia')}</h1>${button(t('See as a list', 'Ver como lista'), { glyph: 'timeline' })}</div>`;
  const galaxyView = (selected) => {
    const items = active.filter((o) => o.id !== 'fair');
    const wide = sky(1280, 1000, { items, reach: 440, bound: 610, label: (o) => (selected ? o.id === 'none' : near(o)), selected }, 640, 490);
    const small = sky(390, 660, { items, reach: 300, counts: true, label: (o) => !selected && situation(o) === 'closing', selected }, 195, 300);
    const spot = selected ? wide.at(selected) : [0, 0];
    return inside('galaxy', `<div class="sky wide-only">${wide.svg}</div><div class="sky phone-only">${small.svg}</div>${list}${controls}${selected ? '' : `<section class="phone-only sheet-up"><h2 class="label m">${t('This week', 'Esta semana')}</h2><ul class="list">${['languages', 'hackathon', 'internship'].map(byId).map((o) => `<li><div><h3 class="h3">${o[lang]}</h3>${when(o)}</div></li>`).join('')}</ul></section>`}${selected ? `<div class="wide-only" style="position:absolute;left:${k.f(spot[0] - 366)}px;top:${k.f(spot[1] - 40)}px;z-index:2">${snippet(byId(selected))}</div><div class="phone-only" style="position:absolute;left:0;right:0;bottom:0;z-index:2">${snippet(byId(selected))}</div>` : ''}`);
  };

  const dates = (o) => {
    const line = timeline({ mode, lang, items: [o], width: 760, last: Math.max(o.window?.[1] ?? 0, o.event?.[1] ?? 0) + 14 });
    return `<svg viewBox="0 0 ${line.width} ${line.height}" width="100%">${line.svg}</svg>`;
  };
  const about = t('Two days to build a project with open data from the city. Teams of two to five people. Beginners are welcome.', 'Dos días para crear un proyecto con datos abiertos de la ciudad. Equipos de dos a cinco personas. No hace falta experiencia.');
  const detail = (o) => inside('timeline', `<div class="stack wide"><a href="#timeline" class="nav" style="gap:8px">${icon('back')}Timeline</a><div class="split"><div class="stack wide"><div class="stack"><h1 class="h1">${o[lang]}</h1>${k.state(0)}</div><div class="row far" style="align-items:flex-end">${count(o, true)}<div class="mono">${t('Applications', 'Plazo')}: ${date(o.window[0], lang)} – ${date(o.window[1], lang)}<br>${t('Event', 'Evento')}: ${k.eventDates(o.event)}</div></div><div class="wide-only">${dates(o)}</div><p style="font-size:18px;max-width:60ch">${about}</p></div>
    <aside class="stack wide"><div class="stack">${main(t('Open website', 'Abrir web'), { glyph: 'open' })}${button(t('Edit', 'Editar'), { glyph: 'edit' })}${button(t('Publish in the Feed', 'Publicar en el Feed'), { glyph: 'feed' })}</div><hr class="rule"><ul class="facts"><li>${icon('place')}${o.place[lang]}</li><li>${icon('tag')}${o.tags[lang].map((x) => tag(x)).join('')}</li><li>${icon('ai')}${t('Created by your AI', 'Creada por tu IA')}</li></ul><hr class="rule">${button(t('Delete', 'Eliminar'), { glyph: 'remove', variant: 'quiet' })}</aside></div></div>`);

  const block = (title, on, note, html) => `<section class="panel stack"><div class="row far" style="flex-wrap:nowrap"><div><h2 class="h3">${title}</h2><p class="m" style="font-size:14px">${note}</p></div>${k.toggle(title, on)}</div>${on ? html : ''}</section>`;
  const formView = (failed) => {
    const o = byId('hackathon');
    return inside('add', `<div class="stack wide">${heading(t('Add an Opportunity', 'Añadir una oportunidad'))}<div class="split"><form class="stack wide">${field(t('Title', 'Título'), { value: o[lang] })}
      ${block(t('Applications', 'Plazo'), true, t('When you can apply', 'Cuándo se puede solicitar'), `<div class="pair">${field(t('Opens (optional)', 'Abre (opcional)'), { value: date(-12, lang, { year: true }), glyph: 'date', mono: true })}${failed ? field(t('Closes', 'Cierra'), { value: date(-20, lang, { year: true }), glyph: 'date', mono: true, error: t('It closes before it opens. Check the two dates.', 'Cierra antes de abrir. Revisa las dos fechas.') }) : field(t('Closes', 'Cierra'), { value: date(1, lang, { year: true }), glyph: 'date', mono: true })}${field(t('Time (optional)', 'Hora (opcional)'), { value: '23:59', mono: true, note: t('Madrid time', 'Hora de Madrid') })}</div>`)}
      ${block(t('Event', 'Evento'), true, t('When it takes place', 'Cuándo se celebra'), `<div class="pair">${field(t('Starts', 'Empieza'), { value: date(19, lang, { year: true }), glyph: 'date', mono: true })}${field(t('Ends (optional)', 'Termina (opcional)'), { value: date(20, lang, { year: true }), glyph: 'date', mono: true })}</div><a href="#vague">${t('I don’t know the exact date', 'No sé la fecha exacta')}</a>`)}
      ${field(t('Link', 'Enlace'), { hint: 'https://', glyph: 'open' })}${field(t('Description', 'Descripción'), { long: true, value: about })}<div class="pair">${field(t('Place', 'Lugar'), { value: o.place[lang], glyph: 'place' })}${field(t('Tags', 'Etiquetas'), { value: o.tags[lang][0], glyph: 'tag' })}</div>${failed ? k.notice('alert', t('It was not saved. Your text is still here.', 'No se ha guardado. Tu texto sigue aquí.')) : ''}${actions(main(t('Save', 'Guardar')), button(t('Cancel', 'Cancelar')))}</form>
      <aside class="stack"><p class="label">${t('How it will look', 'Así se verá')}</p><div class="panel stack"><h3 class="h3">${o[lang]}</h3>${shape(o, 260)}${count(o)}${when(o)}<p class="mono m">${t('Event', 'Evento')}: ${k.eventDates(o.event)}</p></div>${k.notice('copy', t('You already have a similar one: “City hackathon 2025”.', 'Ya tienes una parecida: «Hackathon de la ciudad 2025».'), `<a href="#same">${t('See it', 'Verla')}</a>`)}</aside></div></div>`);
  };

  const people = ['Lucía R.', 'Marcos V.', 'Irene T.', 'Hugo P.'];
  const post = (o, votes, i, own = 'add') => {
    const past = situation(o) === 'passed';
    const act = past ? '' : own === 'added' ? `<span class="row h3" style="gap:8px;min-height:44px">${icon('applied')}${t('In your Timeline', 'En tu Timeline')}</span>` : own === 'mine' ? tag(t('Your Post', 'Tu publicación')) : button(t('Add', 'Añadir'), { glyph: 'add' });
    return `<li class="post ${past ? 'past' : ''}">${k.vote(votes, own === 'added', own === 'mine' ? 'disabled' : '')}<div class="stack" style="gap:6px"><h2 class="h3">${o[lang]}</h2>${when(o)}${shape(o, 200)}${place(o)}<p class="m" style="font-size:14px">${people[i % 4]} · ${t(`${i + 1} h ago`, `hace ${i + 1} h`)}</p></div><div class="do row">${act}${only('menu', t('More', 'Más'), { variant: 'quiet' })}</div></li>`;
  };
  const feedView = (signed = true) => {
    const body = `<div class="stack wide narrow">${heading('Feed', signed ? button(t('Publish', 'Publicar'), { glyph: 'feed' }) : '')}${signed ? '' : k.notice('account', t('Sign in to add these to your Timeline and to vote.', 'Entra para añadirlas a tu Timeline y para votar.'), main(t('Sign in', 'Entrar')))}${k.tabs([t('Newest', 'Recientes'), t('Most voted', 'Más votadas')])}<ul>${post(byId('internship'), 24, 0)}${post(byId('grant'), 41, 1, signed ? 'added' : 'add')}${post(byId('jam'), 12, 2, signed ? 'mine' : 'add')}${post(byId('volunteer'), 8, 3)}</ul></div>`;
    return signed ? inside('feed', body) : outside(body);
  };

  // Priority 2 --------------------------------------------------------
  const pastView = () => inside('galaxy', `<div class="narrow stack wide"><a href="#galaxy" class="nav" style="gap:8px">${icon('back')}${t('Galaxy', 'Galaxia')}</a>${heading(t('What has passed', 'Lo que ya pasó'))}<ul class="list">${[byId('volunteer'), { ...byId('fair'), event: undefined }, { en: 'Data workshop', es: 'Taller de datos', event: [-22, -21] }].map((o, i) => `<li><div><h2 class="h3">${o[lang]}</h2>${when(o)}</div>${i === 1 ? tag(t('Applied', 'Solicitada')) : shape(o, 110)}</li>`).join('')}</ul></div>`);
  const publishView = () => layer(feedView(), t('Publish in the Feed', 'Publicar en el Feed'), `<p class="m">${t('A copy is published. Your state is not shared.', 'Se publica una copia. Tu estado no se comparte.')}</p><ul class="list">${[byId('hackathon'), byId('job'), byId('master')].map((o, i) => `<li ${i ? '' : 'style="box-shadow:inset 6px 0 0 var(--text);padding-left:20px"'}><div><h3 class="h3">${o[lang]}</h3>${when(o)}</div>${i ? '' : icon('applied')}</li>`).join('')}</ul>${actions(main(t('Publish in the Feed', 'Publicar en el Feed')), button(t('Create a new one', 'Crear una nueva')))}`);
  const addView = () => layer(feedView(), t('Add to your Timeline', 'Añadir a tu Timeline'), `<p class="m">${t('It is your own copy. Change what you need.', 'Es tu propia copia. Cambia lo que necesites.')}</p>${field(t('Title', 'Título'), { value: byId('internship')[lang] })}<div class="pair">${field(t('Opens', 'Abre'), { value: date(-5, lang), glyph: 'date', mono: true })}${field(t('Closes', 'Cierra'), { value: date(6, lang), glyph: 'date', mono: true })}</div>${shape(byId('internship'), 260)}${actions(main(t('Add', 'Añadir')), button(t('Cancel', 'Cancelar')))}`);
  const postView = () => {
    const o = byId('job');
    return outside(`<div class="narrow stack wide"><a href="#feed" class="nav" style="gap:8px">${icon('back')}Feed</a><div class="row" style="align-items:flex-start;flex-wrap:nowrap;gap:24px">${k.vote(17)}<div class="stack tight"><h1 class="h1">${o[lang]}</h1><p class="m">Marcos V. · ${t('2 h ago', 'hace 2 h')}</p></div></div>${count(o, true)}<div>${when(o)}${shape(o, 320)}</div><p style="font-size:18px">${t('Small team, first job welcome. You will work on the API and learn from two senior developers.', 'Equipo pequeño, vale como primer empleo. Trabajarás en la API y aprenderás de dos personas con experiencia.')}</p><ul class="facts"><li>${icon('place')}${o.place[lang]}</li><li>${icon('tag')}${tag(o.tags[lang][0])}</li></ul>${actions(main(t('Add to my Timeline', 'Añadir a mi Timeline'), { glyph: 'add' }), button(t('Open website', 'Abrir web'), { glyph: 'open' }))}</div>`);
  };
  const landing = () => {
    const wide = timeline({ mode, lang, items: core.filter((o) => o.id !== 'conference'), width: 1280 });
    return outside(`<div class="stack wide"><div class="split" style="align-items:end"><h1 class="display" style="font-size:clamp(38px,6.2cqi,78px)">${t('What’s next, and how long you have.', 'Qué viene ahora y cuánto te queda.')}</h1><div class="stack"><p style="font-size:18px">${t('Grants, hackathons, jobs and studies on one line, in order of time. Never miss a closing date again.', 'Becas, hackathones, empleos y estudios en una sola línea, por orden de tiempo. Que no se te pase ningún plazo.')}</p>${actions(main(t('Create my Timeline', 'Crear mi Timeline')), button(t('See the Feed', 'Ver el Feed')))}</div></div><p class="m">${t('An example Timeline', 'Una Timeline de ejemplo')}</p><div class="wide-only bleed"><svg viewBox="0 0 ${wide.width} ${wide.height}">${wide.svg}</svg></div><div class="phone-only">${k.stem(core.filter((o) => ['hackathon', 'internship', 'job', 'grant'].includes(o.id)), false)}</div></div>`);
  };
  const plain = (html) => outside(`<div class="slim stack wide" style="padding-block:32px">${html}</div>`, '');
  const signIn = () => plain(`<h1 class="h1">${t('Sign in', 'Entrar')}</h1>${main(t('Continue with Google', 'Continuar con Google'))}<div class="row" style="flex-wrap:nowrap"><hr class="rule" style="flex:1"><span class="m">${t('or', 'o')}</span><hr class="rule" style="flex:1"></div>${field(t('Email', 'Correo'), { hint: t('you@example.com', 'tu@ejemplo.com'), note: t('We send you a code. No password.', 'Te enviamos un código. Sin contraseña.') })}${button(t('Send code', 'Enviar código'))}`);
  const code = () => plain(`<h1 class="h1">${t('Enter the code', 'Escribe el código')}</h1><p>${t('We sent it to', 'Lo hemos enviado a')} <strong>${t('you@example.com', 'tu@ejemplo.com')}</strong>. ${t('It works for 5 minutes.', 'Vale durante 5 minutos.')}</p>${k.codes('4071')}${k.problem(t('That code is not right. You have 2 tries left.', 'Ese código no es correcto. Te quedan 2 intentos.'))}${button(t('Send again in 0:42', 'Reenviar en 0:42'), { state: 'disabled' })}<a href="#email">${t('Use another email', 'Usar otro correo')}</a>`);
  const connect = () => inside('account', `<div class="narrow stack wide">${heading(t('Connect your AI', 'Conecta tu IA'))}<p style="font-size:18px">${t('Send it a poster or a link and it adds the dates to your Timeline.', 'Pásale un cartel o un enlace y añadirá las fechas a tu Timeline.')}</p><div class="stack"><p class="label">${t('Techie address', 'Dirección de Techie')}</p><div class="address"><code>https://techie.example/mcp</code>${button(t('Copy', 'Copiar'), { glyph: 'copy' })}</div></div>${k.tabs(['Claude', t('Others', 'Otras')])}<ol class="stack" style="padding-left:24px"><li>${t('Open the connectors in your settings.', 'Abre los conectores en tus ajustes.')}</li><li>${t('Add a new one and paste the address.', 'Añade uno nuevo y pega la dirección.')}</li><li>${t('Allow access to your Timeline.', 'Permite el acceso a tu Timeline.')}</li></ol><section><h2 class="h2" style="margin-bottom:16px">${t('Connected', 'Conectadas')}</h2><ul class="list"><li><div><h3 class="h3">Claude</h3><p class="mono m">${t('Since', 'Desde el')} ${date(-14, lang, { weekday: false })}</p></div>${button(t('Disconnect', 'Desconectar'))}</li></ul></section></div>`);
  const allow = () => plain(`<div class="row">${icon('ai')}<span class="h3">Claude</span><span class="m">→ Techie</span></div><h1 class="h1">${t('Let Claude use your Timeline?', '¿Dejar que Claude use tu Timeline?')}</h1><ul class="facts"><li>${icon('applied')}${t('It can read, add and edit', 'Puede leer, añadir y editar')}</li><li>${icon('discard')}${t('It cannot delete', 'No puede eliminar')}</li><li>${icon('discard')}${t('It cannot publish in the Feed', 'No puede publicar en el Feed')}</li></ul>${actions(main(t('Allow', 'Permitir')), button(t('Cancel', 'Cancelar')))}`);

  // Priority 3 --------------------------------------------------------
  const first = () => plain(`<h1 class="h1">${t('What should we call you?', '¿Cómo te llamamos?')}</h1>${field(t('Public name', 'Nombre público'), { value: 'Lucía R.', note: t('It appears on what you publish.', 'Aparece en lo que publiques.') })}<h2 class="h2">${t('Start your Timeline', 'Empieza tu Timeline')}</h2><div class="stack">${main(t('Add the first one', 'Añadir la primera'), { glyph: 'add' })}${button(t('See the Feed', 'Ver el Feed'), { glyph: 'feed' })}${button(t('Connect my AI', 'Conectar mi IA'), { glyph: 'ai' })}</div>`);
  const settings = () => inside('account', `<div class="narrow stack wide">${heading(t('Account', 'Cuenta'))}${field(t('Public name', 'Nombre público'), { value: 'Lucía R.' })}<ul class="list"><li><span class="h3">${t('Language', 'Idioma')}</span>${k.tabs(['English', 'Español'], lang === 'es' ? 1 : 0)}</li><li><span class="h3">${t('Theme', 'Tema')}</span>${k.tabs([t('Auto', 'Auto'), t('Day', 'Día'), t('Night', 'Noche')])}</li><li><span class="h3">${t('Connected AIs', 'IA conectadas')}</span><a href="#connect">Claude</a></li><li><div><span class="h3">${t('Sessions', 'Sesiones')}</span><p class="m">${t('This phone and one more', 'Este móvil y otra más')}</p></div><a href="#out">${t('Close the other', 'Cerrar la otra')}</a></li></ul>${actions(button(t('Sign out', 'Cerrar sesión')), button(t('Delete account', 'Borrar la cuenta'), { glyph: 'remove', variant: 'quiet' }))}</div>`);
  const choice = (label, on) => `<li><span>${label}</span>${on ? icon('applied') : '<span style="height:22px"></span>'}</li>`;
  const report = () => layer(feedView(), t('Report this Post', 'Denunciar publicación'), `<p class="m">${t('The author will not know who reported it.', 'Quien la publicó no sabrá quién la denuncia.')}</p><ul class="list">${choice(t('It is false or a scam', 'Es falsa o una estafa'), true)}${choice(t('It is advertising', 'Es publicidad'))}${choice(t('It is offensive', 'Es ofensiva'))}${choice(t('Something else', 'Otra cosa'))}</ul>${actions(main(t('Report', 'Denunciar')), button(t('Cancel', 'Cancelar')))}`);
  const moderation = () => inside('account', `<div class="narrow stack wide">${heading(t('Reports', 'Denuncias'), tag(t('2 to review', '2 por revisar'), true))}${[[t('Win money from home', 'Gana dinero desde casa'), t('False or a scam', 'Falsa o una estafa'), 5], [t('Course with a discount', 'Curso con descuento'), t('Advertising', 'Publicidad'), 2]].map(([title, reason, n]) => `<section class="panel stack"><div><h2 class="h3">${title}</h2><p class="mono m">${reason} · ${n} ${t('reports', 'denuncias')}</p></div>${actions(button(t('Delete Post', 'Eliminar publicación'), { glyph: 'remove' }), button(t('Dismiss report', 'Descartar denuncia'), { variant: 'quiet' }))}</section>`).join('')}</div>`);
  const email = () => `<main class="body"><div class="slim stack wide">${k.logo(28)}<h1 class="h2">${t('Your code to sign in', 'Tu código para entrar')}</h1>${k.slab(`<span class="display" style="font-size:56px;letter-spacing:.06em">407 182</span>`)}<p>${t('It works for 5 minutes. If you did not ask for it, ignore this email.', 'Vale durante 5 minutos. Si no lo has pedido, ignora este correo.')}</p></div></main>`;
  const lost = () => outside(`<div class="empty" style="padding-block:56px"><svg width="240" height="150" viewBox="0 0 240 150" aria-hidden="true"><path d="M0 70L170 75L0 84Z" fill="var(--text)"/>${star(206, 75, 34, 'fill="none" stroke="var(--text)" stroke-width="1.5"', { waist: 0.16 })}</svg><h1 class="h1">${t('There is nothing at this address', 'En esta dirección no hay nada')}</h1><p class="m">${t('It may have been deleted, or the link is incomplete.', 'Puede que se haya eliminado o que el enlace esté incompleto.')}</p>${actions(main(t('Go to the start', 'Ir al inicio')))}</div>`);
  const legal = () => outside(`<article class="narrow stack wide">${heading(t('Privacy', 'Privacidad'))}<p class="mono m">${t('Text still to be written', 'Texto pendiente de redactar')}</p>${[t('What we keep', 'Qué guardamos'), t('Who can see it', 'Quién puede verlo'), t('How to delete it', 'Cómo borrarlo')].map((h) => `<section class="stack"><h2 class="h2">${h}</h2>${[100, 92, 64].map((w) => `<span style="display:block;height:10px;width:${w}%;background:var(--line)"></span>`).join('')}</section>`).join('')}</article>`);

  // States ------------------------------------------------------------
  const blank = (on, title, text, buttons, drawing) => inside(on, `<div class="empty" style="padding-block:40px">${drawing}<h1 class="h2">${title}</h1><p class="m" style="max-width:42ch">${text}</p>${actions(...buttons)}</div>`);
  const bare = `<svg width="300" height="90" viewBox="0 0 300 90" aria-hidden="true"><path d="M0 41L300 45L0 50Z" fill="var(--text)"/>${star(60, 45, 40, 'fill="var(--text)" stroke="var(--bg)" stroke-width="8" paint-order="stroke"', { waist: 0.16, minor: 0.5 })}</svg>`;
  const emptyTimeline = () => blank('timeline', t('There is nothing here yet', 'Aquí no hay nada todavía'), t('Add the first thing you do not want to miss.', 'Añade lo primero que no quieras que se te pase.'), [main(t('Add', 'Añadir'), { glyph: 'add' }), button(t('See the Feed', 'Ver el Feed')), button(t('Connect my AI', 'Conectar mi IA'))], bare);
  const emptyGalaxy = () => blank('galaxy', t('Your Galaxy is empty', 'Tu galaxia está vacía'), t('Each date you add is a Star around this centre.', 'Cada fecha que añadas será una estrella alrededor de este centro.'), [main(t('Add', 'Añadir'), { glyph: 'add' })], `<svg width="300" height="300" viewBox="-300 -300 600 600">${galaxy({ mode, lang, items: [], reach: 290 }).svg.replace(/<text[\s\S]*?<\/text>/g, '')}</svg>`);
  const loading = () => inside('timeline', `<div class="stack wide" aria-busy="true"><span class="row h3">${icon('loading', 'spin')}${t('Loading your dates', 'Cargando tus fechas')}</span>${[70, 45, 88, 56].map((w) => `<span class="skeleton" style="width:${w}%"></span>`).join('')}</div>`);
  const failed = () => blank('timeline', t('Your dates could not be loaded', 'No se han podido cargar tus fechas'), t('They are safe. Check your connection and try again.', 'Están a salvo. Revisa tu conexión y prueba otra vez.'), [main(t('Try again', 'Reintentar'))], icon('offline').replace('class="icon ', 'style="width:72px;height:72px" class="icon '));

  /** `size`: the least height, wide and on a phone. `night` views are drawn at night first. */
  const v = (id, en, es, group, render, options = {}) => ({ id, name: t(en, es), group, render, ...options });
  return [
    v('timeline', 'Timeline', 'Timeline', 1, timelineView),
    v('galaxy', 'Galaxy', 'Galaxia', 1, galaxyView, { night: true, size: [1072, 844] }),
    v('snippet', 'Snippet over a Star', 'Fragmento sobre una estrella', 1, () => galaxyView('hackathon'), { night: true, size: [1072, 844] }),
    v('detail', 'Opportunity details', 'Ficha de la oportunidad', 1, () => detail(byId('hackathon'))),
    v('form', 'Add or edit', 'Añadir o editar', 1, () => formView()),
    v('form-error', 'Add, with an error', 'Añadir, con un error', 1, () => formView(true)),
    v('feed', 'Feed', 'Feed', 1, () => feedView()),
    v('past', 'What has passed', 'Lo que ya pasó', 2, pastView, { night: true }),
    v('publish', 'Publish in the Feed', 'Publicar en el Feed', 2, publishView),
    v('add', 'Add from the Feed', 'Añadir desde el Feed', 2, addView),
    v('post', 'A Post', 'Página de una publicación', 2, postView),
    v('feed-out', 'Feed without an account', 'Feed sin cuenta', 2, () => feedView(false)),
    v('landing', 'Start page', 'Portada sin cuenta', 2, landing),
    v('sign-in', 'Sign in', 'Entrar', 2, signIn),
    v('code', 'Enter the code', 'Escribir el código', 2, code),
    v('connect', 'Connect your AI', 'Conectar tu IA', 2, connect),
    v('allow', 'Allow an AI', 'Autorizar una IA', 2, allow),
    v('first', 'First visit', 'Primer acceso', 3, first),
    v('settings', 'Account and settings', 'Cuenta y ajustes', 3, settings),
    v('report', 'Report a Post', 'Denunciar', 3, report),
    v('moderation', 'Moderation', 'Moderación', 3, moderation),
    v('email', 'Email with the code', 'Correo con el código', 3, email, { size: [420, 420] }),
    v('lost', 'Not found', 'Página no encontrada', 3, lost),
    v('legal', 'Privacy and terms', 'Privacidad y condiciones', 3, legal),
    v('timeline-empty', 'Empty Timeline', 'Timeline vacía', 4, emptyTimeline),
    v('galaxy-empty', 'Empty Galaxy', 'Galaxia vacía', 4, emptyGalaxy, { night: true }),
    v('timeline-loading', 'Loading', 'Cargando', 4, loading),
    v('timeline-failed', 'It could not load', 'No se ha podido cargar', 4, failed),
  ];
}
