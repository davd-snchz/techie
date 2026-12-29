// PROTOTYPE. What changes between the three variants: distance, arm, slant, and what is seen at rest.
const HOLE = 54, FIRST = 84, EDGE = 470;
const between = (stops) => (n) => { const i = Math.max(1, stops.findIndex(([d]) => n <= d)), [a, ra] = stops[i - 1], [b, rb] = stops[i]; return ra + ((rb - ra) * (Math.min(n, b) - a)) / (b - a); };
const GROUPS = [['Estudiar', ['scholarship', 'course']], ['Trabajar', ['internship', 'job']], ['Competir', ['hackathon', 'other']], ['Conocer', ['talk', 'meetup']]];
const VARIANTS = {
  // The brand's: near days are far apart, far months are close together.
  A: { name: 'Disco', tilt: 0.85, phoneTilt: 0.45, roll: -9, radius: (n) => FIRST + (EDGE - FIRST) * (Math.log(1 + Math.min(n, 365)) / Math.log(366)), marks: [7, 30, 90], arm: null },
  // Three rings of the same importance: this week, this month, this year.
  B: { name: 'Mapa', tilt: 0, phoneTilt: 0, roll: 0, radius: between([[0, FIRST], [7, 215], [30, 345], [365, EDGE]]), marks: [7, 30, 365], rings: true, all: true, arm: (o, i) => i % 4 },
  // The distance is almost true to time, and the zoom says how much time fits.
  C: { name: 'Inmersión', tilt: 0.9, phoneTilt: 0.65, roll: 0, span: 38, radius: (n, span) => FIRST + (EDGE - FIRST - 40) * (n / span) ** 0.75, marks: [1, 3, 7, 14, 30, 90, 180, 365], names: 8, arm: (o) => GROUPS.findIndex(([, list]) => list.includes(o.category)), groups: true },
};
