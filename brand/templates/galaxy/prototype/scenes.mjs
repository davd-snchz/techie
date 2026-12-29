// PROTOTYPE. Invented Opportunities, in days from today. w: Application Window, e: Event.
import { sample } from '../../lib/words.mjs';
import { crowd } from '../../ui/crowd.mjs';

const make = (scene, rows) => rows.map(([es, category, dates, place, status], i) => ({ id: `${scene}-${i}`, es, en: es, category, mode: place ? 'in-person' : 'online', ...(place && { place: { es: place, en: place } }), ...(dates.w && { window: dates.w }), ...(dates.e && { event: dates.e }), ...(status && { status }) }));
const numbered = (scene, list) => list.map((o, i) => ({ ...o, id: `${scene}-${i}` }));

export const scenes = {
  normal: ['Normal', numbered('normal', sample.opportunities)],
  week: ['Semana llena', make('week', [
    ['Beca de comedor', 'scholarship', { w: [-20, 0] }],
    ['Hackathon universitario', 'hackathon', { w: [-14, 1], e: [16, 18] }, 'Granada'],
    ['Prácticas en ciberseguridad', 'internship', { w: [-9, 1] }, 'Málaga'],
    ['Encuentro de Python', 'meetup', { e: [2, 2] }, 'Córdoba'],
    ['Prácticas de verano en robótica', 'internship', { w: [-5, 3] }, 'Sevilla'],
    ['Beca de movilidad', 'scholarship', { w: [-30, 3], e: [60, 180] }, 'Turín'],
    ['Curso de fotografía', 'course', { w: [-3, 3], e: [10, 40] }],
    ['Charla sobre energía', 'talk', { e: [4, 4] }, 'Córdoba'],
    ['Concurso de relatos', 'other', { w: [-40, 4] }],
    ['Congreso de inteligencia artificial', 'talk', { w: [-15, 2], e: [5, 6] }, 'Madrid', 'applied'],
    ['Oferta de desarrollo web', 'job', { w: [-2, 6] }],
    ['Beca de colaboración', 'scholarship', { w: [6, 20] }, 'Córdoba'],
    ['Game jam de enero', 'hackathon', { e: [6, 8] }],
    ['Máster en ingeniería', 'course', { w: [-10, 38] }, 'Madrid'],
  ])],
  gap: ['Huecos largos', make('gap', [
    ['Prácticas en un estudio', 'internship', { w: [-6, 5] }, 'Sevilla'],
    ['Encuentro de diseño', 'meetup', { e: [9, 9] }, 'Málaga'],
    ['Programa de verano', 'course', { w: [58, 96], e: [190, 204] }, 'Lisboa'],
    ['Congreso de robótica', 'talk', { w: [-20, 12], e: [131, 133] }, 'Valencia', 'applied'],
    ['Beca de posgrado', 'scholarship', { w: [168, 200] }],
  ])],
  overlap: ['Plazos solapados', make('overlap', [
    ['Beca de investigación', 'scholarship', { w: [-25, 11] }, 'Granada'],
    ['Prácticas en datos', 'internship', { w: [-2, 14] }],
    ['Hackathon de salud', 'hackathon', { w: [-10, 18], e: [24, 25] }, 'Madrid'],
    ['Curso de electrónica', 'course', { w: [4, 22], e: [30, 75] }, 'Córdoba'],
    ['Oferta backend junior', 'job', { w: [-7, 25] }, 'Sevilla'],
    ['Intercambio de primavera', 'scholarship', { w: [8, 31], e: [70, 160] }, 'Oporto'],
    ['Concurso de drones', 'other', { w: [-15, 33], e: [52, 52] }, 'Valencia', 'applied'],
    ['Máster en robótica', 'course', { w: [15, 48] }, 'Málaga'],
    ['Beca de idiomas', 'scholarship', { w: [-1, 52] }],
    ['Prácticas en laboratorio', 'internship', { w: [-4, 40] }, 'Granada', 'applied'],
  ])],
  many: ['Muchas (57)', numbered('many', [...sample.opportunities.slice(0, 7), ...crowd(50)])],
  huge: ['Demasiadas (200)', numbered('huge', [...sample.opportunities, ...crowd(190)])],
  over: ['Más de 200 (260)', numbered('over', [...sample.opportunities, ...crowd(250)])],
  few: ['Solo dos', make('few', [
    ['Beca de idiomas', 'scholarship', { w: [10, 41] }],
    ['Encuentro de Linux', 'meetup', { e: [23, 23] }, 'Córdoba'],
  ])],
};
