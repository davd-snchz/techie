# PROTOTYPE, throwaway

Question: how should the Timeline look and behave? ([Timeline prototype](https://github.com/davd-snchz/techie/issues/10))

`?variant=D`, the default, is the chosen one: A on a wide screen, with a scale of days, and C on a phone.

Three variants on one page, switchable with `?variant=` or the bar at the bottom, each with six sets of invented data (`?data=`):

- **A, Spikes**: the brand's Timeline. True to time, one spike per Opportunity, only one speaks, in a fixed panel.
- **B, Lanes**: true to time, one row per Opportunity with its name, its whole Application Window and its Event.
- **C, Branches**: a vertical line, evenly spaced, one branch per date, with the time left written on each.

Run `npm run timeline:prototype` in `brand/templates/` and open `out/timeline/prototype.html`.
