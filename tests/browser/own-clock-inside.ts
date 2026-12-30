/** Runs inside the server that `own-clock.ts` starts, and stops its clock at each moment that it is told. */
process.on('message', (moment) => {
  process.env.TECHIE_NOW = String(moment);
  process.send!('done');
});
