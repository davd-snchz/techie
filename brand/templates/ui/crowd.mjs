// Many invented Opportunities, always the same ones, to see how the views hold up when they are full.
import { random } from '../lib/shapes.mjs';
import { categories } from '../lib/words.mjs';

const about = [{ en: 'data', es: 'datos' }, { en: 'robotics', es: 'robótica' }, { en: 'design', es: 'diseño' }, { en: 'energy', es: 'energía' }, { en: 'security', es: 'seguridad' }];
export function crowd(count) {
  const next = random(77), kinds = Object.keys(categories);
  return Array.from({ length: count }, (_, i) => {
    const category = kinds[i % kinds.length], subject = about[i % about.length], day = 2 + Math.round(next() ** 1.7 * 300), kind = next(), long = 15 + Math.round(next() * 40);
    const dates = kind < 0.55 ? { window: [-Math.ceil(next() * 7), day], ...(next() < 0.4 && { event: [day + long, day + long + 1] }) } : kind < 0.72 ? { window: [day + 3, day + 3 + long] } : kind < 0.9 ? { event: [day, day + 1] } : { window: [-6, 5], event: [day + 8, day + 9], status: 'applied' };
    return { id: `crowd-${i}`, en: `${categories[category].en}: ${subject.en}`, es: `${categories[category].es}: ${subject.es}`, category, mode: 'online', ...dates };
  });
}
