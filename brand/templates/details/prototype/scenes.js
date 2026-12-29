// PROTOTYPE. Invented cases, counted in days from TODAY.
const iso = (n) => { const d = new Date(`${TODAY}T00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const at = (n, time = '', zone = 'Europe/Madrid') => ({ date: n === null ? '' : iso(n), time, zone });
const none = () => at(null);
const make = (o) => ({ title: '', window: null, event: null, category: '', mode: '', place: '', link: '', text: '', status: 'pending', origin: null, post: '', ...o });
const LONG = 'Dos días para crear un proyecto con datos abiertos de la ciudad. Equipos de dos a cinco personas. No hace falta experiencia.\n\nHay que llevar portátil. La comida está incluida.\n\nEtapas: la primera mañana se forman los equipos, y la segunda tarde se presentan los proyectos.';
const hack = { title: 'Hackathon de la ciudad', window: { opens: at(-12), closes: at(1, '14:00') }, event: { starts: at(19, '09:00'), ends: at(20) }, category: 'hackathon', mode: 'in-person', place: 'Córdoba', link: 'https://hackathon.example', text: LONG };
const SCENES = {
  urgent: ['Cierra mañana', 'view', make(hack)],
  applied: ['Solicitada, con evento', 'view', make({ title: 'Congreso de estudiantes', window: { opens: none(), closes: at(4) }, event: { starts: at(74), ends: at(76) }, status: 'applied', category: 'talk', mode: 'in-person', place: 'Madrid', link: 'https://congreso.example', text: 'Tres días de charlas. Con la solicitud va incluida la cena del segundo día.', post: 'mine' })],
  unopened: ['Aún no abre, solo plazo', 'view', make({ title: 'Beca de investigación', window: { opens: at(12), closes: at(45) }, category: 'scholarship', link: 'https://beca.example' })],
  event: ['Solo evento, sin enlace', 'view', make({ title: 'Game jam de invierno', event: { starts: at(33), ends: at(35) }, category: 'hackathon', mode: 'online' })],
  zone: ['Hora de Boston, creada por IA', 'view', make({ title: 'Summer Research Program', window: { opens: at(-3), closes: at(24, '18:00', 'America/New_York') }, event: { starts: at(160), ends: at(220) }, category: 'internship', mode: 'both', place: 'Boston', link: 'https://research.example', text: 'Prácticas de investigación de diez semanas. Pide dos cartas de recomendación.', origin: { icon: 'ai', words: `Creada por Claude el ${date(-6, 'es', { weekday: false })}` } })],
  passed: ['Pasada, con evento por delante', 'view', make({ ...hack, window: { opens: at(-30), closes: at(-3) } })],
  discarded: ['Descartada', 'view', make({ title: 'Oferta backend junior', window: { opens: none(), closes: at(27) }, status: 'discarded', category: 'job', mode: 'both', place: 'Sevilla', link: 'https://empleo.example' })],
  copied: ['Añadida desde el Feed', 'view', make({ title: 'Máster en robótica', window: { opens: none(), closes: at(88) }, category: 'course', mode: 'in-person', place: 'Málaga', link: 'https://master.example', post: 'original', origin: { icon: 'feed', words: 'Añadida desde una publicación de marcosv' } })],
  long: ['Título y texto muy largos', 'view', make({ ...hack, title: 'Programa internacional de verano para estudiantes de ingeniería, ciencias y humanidades de universidades del sur de Europa', text: Array(6).fill(LONG).join('\n\n') })],
  add: ['Añadir, en blanco', 'add', make({})],
  post: ['Añadir desde el Feed', 'post', make({ ...hack, title: 'Prácticas de verano', window: { opens: none(), closes: at(6) }, event: null, category: 'internship', mode: 'online', place: '', link: 'https://master.example', origin: { icon: 'feed', words: 'Añadida desde una publicación de Lucía R.' } })],
  publish: ['Publicar en el Feed', 'publish', make(hack)],
};
/** What the person already has, to look for duplicates. */
const MINE = [SCENES.copied[2], SCENES.applied[2], SCENES.unopened[2]];
