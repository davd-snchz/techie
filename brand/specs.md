# Specs

> Status: draft v0.2. How to use the brand, in the same sections as the my-space-base brand
> page. Values live in `tokens.json`; when a number here and a token differ, the token wins.

## 01 Mark

A burst of fourteen points, the shape of an Event. Today's star is cut out of its centre, and
one point is red: the date that comes next.

| File | Use |
|---|---|
| `assets/mark-day.svg`, `assets/mark-night.svg` | From 25 px up, on each surface. |
| `assets/mark-small-day.svg`, `assets/mark-small-night.svg` | 16 to 24 px, favicon. Eight points and a plain star. |
| `assets/lockup-day.svg`, `assets/lockup-night.svg` | Mark and wordmark. At least 24 px high. |
| `assets/mark-mono.svg`, `assets/lockup-mono.svg` | On red, or in one-colour print. Takes `currentColor`. |

- Clear space: a quarter of the mark on every side.
- The red point is always the second one, just after twelve o'clock.
- Do not turn the mark, fill the star, add a circle around it or use a second red point.

## 02 Palette

| Name | Token | Use |
|---|---|---|
| Paper | `color.paper`, `color.panel` | Day background, cards |
| Ink | `color.ink`, `color.panel-on-ink` | Text and blades, night background |
| Grey | `color.muted`, `color.line` and their night pairs | Secondary text, hairlines |
| Edge | `color.edge`, `color.edge-on-ink` | Dates in their last week |

- Red is only for a date that is a week or less away, as text or shape, and for the point of the mark.
- Never red: buttons, links, focus, errors, the Feed's Upvotes, decoration.
- Errors use an icon and words. Destructive actions say what they do.
- `npm run check` in `templates/` verifies every pair (WCAG 2.2 AA).

## 03 Type

- **Archivo**, wide: names, headlines, counts and buttons. `black` from the heading size up, `bold` below it.
- **Geist**: anything longer than one line.
- **Geist Mono**: dates, times and tags.
- One `count-xl` per view: the next thing to do.
- Only the wordmark and the "today" tag are in capitals.

## 04 Space and edges

- Square corners everywhere. No shadows: a hairline separates, or a change of surface.
- Buttons, tags and tabs have slanted ends (`cut`), leaning right like the blades.
- One heavy ink block per view at most, with its top edge slightly tilted.

## 05 Image

| Meaning | In the Timeline | In the Galaxy | Colour |
|---|---|---|---|
| Application Window, open | Blade, sharp at the closing date | Curved blade that leaves the Black Hole | Ink, or red in the last week |
| Application Window, not open yet | Hatched blade | Hatched blade, with a hollow star where it opens | Ink |
| Closing date | The point of the blade, with the days left | Star. Eight points in the last week, four before | Ink, or red in the last week |
| Event | Burst of fourteen points | Burst of fourteen points | Ink |
| Applied | Hollow blade with a check | Only its Event, with a check | Ink |
| Discarded | Hollow blade, `text-muted`, name struck through | Not shown | Grey |
| Passed | Left of today, `text-muted` | A small star inside the Black Hole | Grey |
| Now | The large star on the line | The Black Hole | Ink |

- The thread that joins the Stars of an Opportunity is a thin blade along the same curve.
- Behind the Galaxy there are only three circles: 7, 30 and 90 days.
- Speed lines are for posts and empty states. Never behind the Timeline, the Galaxy or text to read.

These are the looks. Scale, layout and interaction belong to the
[Timeline](https://github.com/davd-snchz/techie/issues/10) and
[Galaxy](https://github.com/davd-snchz/techie/issues/11) prototypes.

## 06 Voice

In [`voice.md`](voice.md).

## 07 Pieces

Rendered by `templates/`. Platform sizes change: check them again on the day you use a piece.

| Piece | Where | Size | Surface |
|---|---|---|---|
| avatar | GitHub, social profiles | 1024×1024 px | Day or night |
| og | Link previews, one per language | 1200×630 px | Night, with the Galaxy |
| social-preview | GitHub repo | 1280×640 px | Day, with the Timeline |
| post | Instagram, LinkedIn | 1080×1350 px | Red in the last week, night before |
| story | Instagram | 1080×1920 px | Night; nothing in the top and bottom 250 px |
| timeline, galaxy | Reference drawings | 1600 px wide | Both |

## Motion

- The Galaxy turns once every ten minutes.
- The swallow plays once when a date passes: the star stretches towards the Black Hole and falls in.
- With reduced motion everything is still, and nothing is lost: shape and size already say it.
