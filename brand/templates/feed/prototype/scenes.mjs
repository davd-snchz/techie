// PROTOTYPE. Invented Posts, in days from today. w: Application Window, e: Event, ago: days since it was published.
import { crowd } from '../../ui/crowd.mjs';
import { random } from '../../lib/shapes.mjs';
import { categories, situation } from '../../lib/words.mjs';

const make = ([id, es, category, dates, place, mode, votes, ago, by, extra = {}]) => ({ id, es, en: es, category, mode, ...(place && { place: { es: place, en: place } }), ...(dates.w && { window: dates.w }), ...(dates.e && { event: dates.e }), votes, ago, by, link: `${id}.example`, desc: '', ...extra });

const posts = [
  ['practicas', 'Prácticas de verano', 'internship', { w: [-5, 6] }, '', 'online', 24, 0, 'Lucía R.', { desc: 'Ocho semanas en un equipo de producto, con tutora. Piden estar en tercero o cuarto.\nSe hace una prueba corta en línea antes de la entrevista.' }],
  ['backend', 'Oferta backend junior', 'job', { w: [-3, 27] }, 'Sevilla', 'both', 17, 0, 'marcosv', { desc: 'Equipo pequeño, vale como primer empleo. Trabajarás en la API y aprenderás de dos personas con experiencia.' }],
  ['hack-ciudad', 'Hackathon de la ciudad', 'hackathon', { w: [-12, 1], e: [19, 20] }, 'Córdoba', 'in-person', 9, 1, 'marcosv', { desc: 'Dos días para crear un proyecto con datos abiertos de la ciudad. Equipos de dos a cinco personas. No hace falta experiencia.' }],
  ['beca-inv', 'Beca de investigación', 'scholarship', { w: [12, 45] }, 'Granada', 'in-person', 41, 1, 'Irene Torres', { copied: true, desc: 'Para empezar en un grupo de investigación durante el último curso.' }],
  ['jam', 'Game jam de invierno', 'hackathon', { e: [33, 35] }, '', 'online', 12, 2, 'david', { mine: true, edited: 0, desc: 'Un fin de semana para hacer un juego. El tema se anuncia al empezar.' }],
  ['charla', 'Charla de robótica', 'talk', { e: [5, 5] }, 'Córdoba', 'in-person', 3, 3, 'hugo.p', { link: '', desc: 'Entrada libre hasta completar el aforo.' }],
  ['idiomas', 'Beca de idiomas', 'scholarship', { w: [-9, 0] }, '', 'online', 56, 4, 'Lucía R.', { voted: true, desc: 'Cubre la matrícula de un curso intensivo.' }],
  ['intercambio', 'Intercambio internacional para estudiantes de último curso de ingeniería con estancia en empresa y curso de idioma', 'scholarship', { w: [30, 214] }, 'Turín', 'in-person', 128, 6, 'Oficina de movilidad', { edited: 2, desc: 'Un curso completo fuera, con una estancia de tres meses en una empresa de la zona.\nCubre el viaje, el alojamiento y el curso de italiano.\nHay que enviar el expediente, una carta de motivación y dos referencias.' }],
  ['python', 'Encuentro de Python', 'meetup', { e: [9, 9] }, 'Málaga', 'in-person', 7, 7, 'hugo.p', { desc: 'Dos charlas cortas y después un rato para conocerse.' }],
  ['datos', 'Curso de datos en línea', 'course', { w: [-10, 2], e: [-1, 18] }, '', 'online', 15, 8, 'nuria_m', { copied: true, settled: true, desc: 'Ya ha empezado, pero se puede entrar hasta que cierre el plazo.' }],
  ['master', 'Máster en robótica', 'course', { w: [20, 88] }, 'Málaga', 'in-person', 30, 11, 'Irene Torres', { desc: 'Un año, con prácticas en laboratorio.' }],
  ['maraton', 'Maratón de código', 'hackathon', { e: [-1, 1] }, '', 'online', 5, 12, 'nuria_m', { desc: 'Se puede entrar en cualquier momento.' }],
].map(make);
const passed = make(['voluntariado', 'Voluntariado del congreso', 'other', { w: [-40, -8] }, 'Málaga', 'in-person', 8, 30, 'david', { mine: true, desc: 'Ayuda a recibir a la gente y a preparar las salas.' }]);
const passedOther = make(['taller', 'Taller de datos', 'course', { e: [-22, -21] }, 'Jaén', 'in-person', 14, 40, 'marcosv', { desc: 'Dos tardes de introducción.' }]);

const next = random(41), names = ['Lucía R.', 'marcosv', 'Irene Torres', 'hugo.p', 'nuria_m'];
const full = crowd(70).filter((o) => o.status !== 'applied' && !['passed'].includes(situation(o))).map((o, i) => ({ ...o, votes: Math.round(next() ** 4 * 1300), ago: 2 + Math.floor(i / 3), by: names[i % 5], link: `${categories[o.category].en.split(' ')[0].toLowerCase()}-${i}.example`, desc: 'Descripción inventada para ver cómo queda un Feed lleno.' }));

export const scenes = { normal: ['Normal', [...posts, passed, passedOther]], full: ['Lleno', [...posts, ...full, passed, passedOther]], empty: ['Vacío', []] };

/** What is in the person's own Timeline: to publish from, and to find duplicates. `link` in common with a Post is a duplicate. */
export const own = [
  make(['o-hack', 'Hackathon de la ciudad', 'hackathon', { w: [-12, 1], e: [19, 20] }, 'Córdoba', 'in-person', 0, 0, 'david', { link: 'hack-ciudad.example', desc: 'Datos abiertos, equipos de dos a cinco.' }]),
  make(['o-drones', 'Concurso de drones', 'other', { w: [-6, 18] }, 'Valencia', 'in-person', 0, 0, 'david', { desc: 'Por equipos, con categoría para principiantes.' }]),
  make(['o-foto', 'Curso de fotografía', 'course', { w: [-3, 3], e: [10, 40] }, '', 'online', 0, 0, 'david', { link: '', desc: 'Una tarde por semana.' }]),
  make(['o-datos', 'Curso de análisis de datos', 'course', { w: [-10, 2] }, '', 'online', 0, 0, 'david', { link: 'datos.example' }]),
];
