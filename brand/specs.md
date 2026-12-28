# Specs

> Status: draft v0.3. How to use the brand, in the same sections as the my-space-base brand
> page. Values live in `tokens.json`; when a number here and a token differ, the token wins.

## 01 Mark

A burst of fourteen points. Today's star is cut out of its centre, and
one point is red: the date that comes next.

| File | Use |
|---|---|
| `assets/mark-day.svg`, `assets/mark-night.svg` | From 25 px up, on each surface. |
| `assets/mark-small-day.svg`, `assets/mark-small-night.svg` | 16 to 24 px, favicon. Eight points and a plain star. |
| `assets/lockup-day.svg`, `assets/lockup-night.svg` | Mark and wordmark. At least 24 px high. |
| `assets/mark-mono.svg`, `assets/lockup-mono.svg` | On red, or in one-colour print. Takes `currentColor`. |

- Clear space: a quarter of the mark on every side.
- The red point is always the second one, just after twelve o'clock.
- The mark stays outside the Timeline and the Galaxy. There, a burst is an Event: twelve points, solid, no star.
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
| Event | Burst of twelve points, solid. Larger in its last week | The same burst | Ink, never red |
| Event of several days | The burst with a blade as its tail | The same, along the curve | Ink |
| Event ahead, but the window closed without applying | Grey burst, no large number | The same | Grey |
| Closes today | A red blade and the largest star, with the time | The largest star | Red |
| No exact date | Off the scale, with a dotted line and a hollow star | Not shown | Grey |
| Applied | Hollow blade with a check | Its Event with a check, or a hollow star with a check | Ink |
| Discarded | Hidden until its filter is on. Hollow blade, `text-muted`, name struck through | Not shown | Grey |
| Passed | Left of today, `text-muted` | A small star inside the Black Hole | Grey |
| Now | The large star on the line | The Black Hole | Ink |

- The thread that joins the Stars of an Opportunity is a thin blade along the same curve.
- Behind the Galaxy there are only three circles: 7, 30 and 90 days.
- Speed lines are for posts and empty states. Never behind the Timeline, the Galaxy or text to read.

These are the looks. Scale, layout and interaction belong to the
[Timeline](https://github.com/davd-snchz/techie/issues/10) and
[Galaxy](https://github.com/davd-snchz/techie/issues/11) prototypes.

### On a phone

- The Timeline is a blade that runs down the left edge. Every branch leaves to the right, in order of its next date.
- The days left stand at the right of the name, only in the last week. An empty stretch of three weeks or more is written down.
- The Galaxy writes the days left beside its closest Stars, and their names in a panel below.

## 06 Interface

The elements and views are drawn as real HTML in [`templates/ui/`](templates/ui/). `npm run ui`
writes a page with all of them, by day and at night, wide and on a phone.

- **Buttons**: one main button per view, solid ink. The others are outlined, or quiet when they delete. 44 px at least.
- **States**: hover makes the edge heavier, focus adds an outline 3 px away, loading turns a star, disabled is dashed.
- **Fields**: white or `panel`, square, with the label above. An error is a heavy lower edge, an icon and how to fix it.
- **Deleting** is never red. It has the bin, says what it deletes and asks first, or offers to undo.
- **Icons**: solid, on a 24 px grid, with cut ends. An icon alone always has a name for screen readers.
- **Navigation**: Timeline, Galaxy, Feed. The current one has a blade under it. On a phone, a bar at the bottom with Add in the centre.
- **Layers** (publish, add, report) sit in the centre, or rise from the bottom on a phone.
- **A number never goes without its verb**: "Opens in 12 days", not "12 days".
- "Continue with Google" must follow Google's own rules for its button. Check them when it is built.

## 07 Voice

In [`voice.md`](voice.md).

## 08 Pieces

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
