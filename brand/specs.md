# Specs

> Status: draft v0.1. How to use the brand. Values live in `tokens.json`; when a number
> here and a token differ, the token wins.

## Mark

A dark disk, the Black Hole, and a spiral of five arcs falling into it. Each arc is one step
of time, and each is longer than the next: far is long, now is short.

| File | Use |
|---|---|
| `assets/mark-day.svg`, `assets/mark-night.svg` | From 25 px up, on each surface. On night the disk turns white. |
| `assets/mark-small-day.svg`, `assets/mark-small-night.svg` | 16 to 24 px, favicon. Three arcs instead of five. |
| `assets/mark-mono.svg`, `assets/lockup-mono.svg` | On a time colour, or in one-colour print. Takes `currentColor`. |
| `assets/lockup-day.svg`, `assets/lockup-night.svg` | Mark and wordmark. At least 24 px high. |

- Clear space: the radius of the disk on every side.
- Do not turn it, recolour the arcs, change their order or close the spiral.
- The mark is the only place where the five colours appear without meaning a date.

## Colour: the time left

| Step | Days left | Colour |
|---|---|---|
| `time.far` | More than 90 | Blue |
| `time.season` | 31 to 90 | Green |
| `time.month` | 8 to 30 | Yellow |
| `time.week` | 2 to 7 | Orange |
| `time.now` | 0 or 1, or happening now | Red |

- The count runs to the date that matters: the closing of an open Application Window, or the start of an Event.
- Text on a time colour is always ink. Text is never set in a time colour.
- On day, a time colour always has the `outline` around it.
- Buttons, links, focus and selection use ink on day and paper on night, never a time colour.
- Errors use an icon and words, not red.
- Colour is never the only sign: the count is written next to it.

## Shape: what it is

| Meaning | In the Galaxy | In the Timeline | Colour |
|---|---|---|---|
| Application Window, open | Ring | Hollow bar | Time left to close |
| Event | Disk | Solid bar | Time left to start |
| Application Window, not open yet | Dashed ring | Dashed bar | None, `text-muted` |
| Applied | Ring with a check | Ring with a check | None, `text`. Its Event keeps its colour. |
| Discarded | Thin struck ring | Thin struck ring, muted title | None, `text-muted` |
| Passed | Small dot, then inside the Black Hole | Small dot, muted title | None, `text-muted` |

These are the looks. The layout, the scale and the interaction belong to the
[Timeline](https://github.com/davd-snchz/techie/issues/10) and
[Galaxy](https://github.com/davd-snchz/techie/issues/11) prototypes.

## Type

- Geist for everything, Geist Mono for dates, times and tags.
- One `count-xl` per view: the next thing to do. Every other count uses `count`.
- Headlines are bold and tight. No serif and no italics.

## Motion

- The Galaxy turns once every ten minutes.
- The swallow plays once when a date passes, and is never looped or used for anything else.
- With reduced motion everything is still, and nothing is lost: colour and shape already say it.

## Pieces

Rendered by `templates/`. Platform sizes change: check them again on the day you use a piece.

| Piece | Where | Size | Surface |
|---|---|---|---|
| avatar | GitHub, social profiles | 1024×1024 px | Day or night |
| og | Link previews, one per language | 1200×630 px | Night, with the Galaxy |
| social-preview | GitHub repo | 1280×640 px | Day, with the Timeline |
| post | Instagram, LinkedIn | 1080×1350 px | One time colour, the one of its count |
| story | Instagram | 1080×1920 px | Night; nothing in the top and bottom 250 px |
| board | The whole brand at a glance | 1600×1830 px | Both |
