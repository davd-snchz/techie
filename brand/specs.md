# Specs

> Status: draft v0.8. How to use the brand, in the same sections as the my-space-base brand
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
| Edge | `color.edge`, `color.edge-on-ink` | Pending closing dates in their last week |

- Red is only for the closing date of a pending Opportunity, a week or less away, as text or shape, and for the point of the mark. It means there is still something to do and little time for it.
- An opening, an Event or anything already applied to is never red. Size and the count say it is close.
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
| Closes today | A red blade and the largest star, with the time | The largest star | Red |
| Applied | Hollow blade with a check | Its next date, with a check when selected | Ink |
| Discarded | Not shown. It has its own list | Not shown | - |
| Passed | Not shown | Inside the Black Hole, as a list | - |
| Now | The large star on the line | The Black Hole | Ink |

- The table says how an Opportunity looks when it speaks. At rest, in the Timeline it is only a spike on its next date: Applications go up and Events go down, and the closer the date, the longer the spike. Red, hatched and hollow keep their meaning.
- Images out of the product, where nobody can point at a spike, draw the blades with their names instead.
- At rest, each Opportunity in the Galaxy is only the Star of its next date. Its blade, its thread and the rest of its Stars appear when it is selected.
- The Galaxy is a disc in space, seen at a slant. What is near looks a little larger.
- Behind it there are only the four golden curves, as hairlines, and the words "7, 30 and 90 days". The Black Hole is empty and has one thin ring.
- Speed lines are for posts and empty states. Never behind the Timeline, the Galaxy or text to read.

The scale, layout and interaction of the Timeline were tried in its
[prototype](https://github.com/davd-snchz/techie/issues/10). Those of the Galaxy belong to
[its own](https://github.com/davd-snchz/techie/issues/11).

### Only one speaks

This is the rule of the Galaxy, and of the Timeline on a wide screen. On a phone, every branch of the Timeline has its words.

- An Opportunity that is not selected is only a shape: no name, no number, no date. The scale is always written.
- The panel speaks about one Opportunity: the count, the name, the date, the Category and the place. It keeps its size. Its name and a button both open the full details.
- **Timeline**: with nothing selected, the panel is about the one that speaks first. It only changes when the person points at, focuses or selects another spike, never on its own. Its spike grows, and the blade or burst of its next date appears at the tip, with no box behind it. The panel has no box either: it stands on the background.
- **Galaxy**: the panel only exists while a Star is selected, so the shape stays clean. Before that, a small snippet floats next to one Star: the name, the count with its verb and the exact date, with no buttons and no very large count.
- With nothing selected, the snippet is a preview that moves to the next Star every five seconds, in the order below. Previous, Pause and Next are in a small bar outside the disc. With the preview off, the bar goes too and no text is left over the Stars.
- With a mouse, the spike or the Star under the pointer speaks too, without selecting it: in the panel of the Timeline, in the snippet of the Galaxy. The keyboard focus does the same. There is never more than one snippet: the preview waits, and goes on when the pointer leaves.
- That change is not the turning of the Galaxy. The Galaxy turns on its own, always, and a new preview never moves a Star.
- When one is selected in the Galaxy, the panel appears, the preview stops and the other Stars fade. The pointer can still bring up the snippet of another one, to compare. Letting go removes the panel and starts the preview again from the first one.

### Who speaks first

The one whose Next Date has the least time left. Two kinds go after all the others, and only speak first when nothing else is left:

- What is applied to and has only an Application Window. It stays in sight, hollow and with its check, until it closes.
- An Event under way, from the day after it starts. It says "Under way, ends in 3 days".

The Timeline and the preview of the Galaxy use this same order.

### On a phone

- The Timeline is a blade that runs down the left edge, evenly spaced, with a branch to the right for each date still ahead, in order of time. The closer the date, the longer the branch.
- Every branch has its words: the time left with its verb, the name and the exact date. There is no panel. The first branch is the one that speaks first, and the only one with the very large count and its buttons in sight.
- An Opportunity has one branch for each of its dates, so it can appear twice: "6 days left" and, further down, "Starts in 19 days". The Next Date is in ink, or red if it is urgent; the later ones are thinner, in grey, and say whose they are. Once applied, a date of its Application Window has no branch if there is an Event.
- At the tip, an Event has its burst and an opening has a hollow star over a hatched branch. A closing date is only the point.
- Touching a branch opens it in place, with the Category, the place and the buttons, and underlines the other branch of the same Opportunity. "See details" opens the full details.
- The branches are grouped under "This week" and then by month. An empty stretch of three weeks or more is written down.
- One filter: all, pending or applied. There is no scale and no number of Opportunities to choose.
- In the Galaxy the snippet of the preview floats as on a wide screen. Touching a Star selects it at once and the panel rises from the bottom; touching the background closes it. A finger only turns the Galaxy and selects: Stars cannot be pulled.

### The Timeline answers

`npm run timeline` in `templates/` writes a page to play with. It is the reference for everything here.

- **Bend**, with a mouse: a spike can be taken by its tip and bent sideways, like grass. Its base stays on its date, it bends its neighbours, and its blade hides meanwhile. On letting go, all of them come back with one soft sway.
- **Move**: dragging anywhere else moves the line through time. A button says how many are further on, and another one goes back to today.
- **Options**: all the Opportunities or only the next 30 or 8, and days, weeks or months. It always opens in weeks: the scale never changes on its own, however full the week is.
- **Days** is for a full week: each day has its weekday and date, and the spikes of one day stand apart, so that each can be pointed at. In weeks and months they stand close together.

### The Galaxy answers

`npm run galaxy` in `templates/` writes a page to play with. It is the reference for everything here.

- **Turn**: dragging the background turns the Galaxy and changes its slant.
- **Pull**, with a mouse: a Star can be pulled from its place. A thread ties it to that place, gets thinner as it stretches and has a longest length. On letting go, the Star springs back. Its date never changes.
- **Collide**: a Star that is pulled pushes the others aside. If it goes fast it hits them, gently. Each one goes back on its own thread, with one soft bounce at most.
- **Options**, for the person to play with: all the Opportunities or only the next 30 or 8, 2, 4 or 10 minutes per turn, lines, and the change of preview. The first time: all, 2 minutes, with lines and with preview.

## 06 Interface

The elements and views are drawn as real HTML in [`templates/ui/`](templates/ui/). `npm run ui`
writes a page with all of them, by day and at night, wide and on a phone.

- **Buttons**: one main button per view, solid ink. The others are outlined, or quiet when they delete. 44 px at least.
- **States**: hover makes the edge heavier, focus adds an outline 3 px away, loading turns a star, disabled is dashed.
- **Fields**: white or `panel`, square, with the label above. An error is a heavy lower edge, an icon and how to fix it.
- **Deleting** is never red. It has the bin, says what it deletes and asks first, because it is permanent. Undo is only for changes of Status.
- **Icons**: solid, on a 24 px grid, with cut ends. An icon alone always has a name for screen readers.
- **Category**: eight fixed ones, each with its icon and its name.
- **Day or night** is chosen only in Settings: By view, Day or Night. By view is the default: day for the Timeline, the Feed and everything else, night for the Galaxy. It does not follow the theme of the device. No view has a switch of its own.
- **Navigation**: Timeline, Galaxy, Feed. The current one has a blade under it. On a phone, a bar at the bottom with Add in the centre.
- **Layers** (publish, add, report) sit in the centre, or rise from the bottom on a phone.
- **A number never goes without its verb**: "Opens in 12 days", not "12 days".
- "Continue with Google" must follow Google's own rules for its button. Check them when it is built.

### Drawings to update

`templates/` still draws some things as they were in v0.6. Where they differ, this file wins:

- The panel of the Galaxy at rest, instead of the snippet.
- The white or black switch in the Timeline and the Galaxy, and "Auto" in Settings.
- Something applied to that has only an Application Window, in order with the rest instead of after them.
- An Event under way goes last from the day it starts, instead of the day after.
- The Timeline on a phone, with nameless spikes and a panel, instead of branches with words.
- The Timeline on a wide screen without the scale of days, and with the spikes of the Events crossing the dates written under the line. Those dates must stay clear.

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

- The Galaxy turns once every two minutes. While a Star is selected, pulled or under the pointer it slows down to a seventh, without stopping.
- The swallow plays once when a date passes: the star stretches towards the Black Hole and falls in.
- The preview of the Galaxy changes with a short fade. Pause stops it.
- With reduced motion everything is still, the preview stays on the first one, and nothing is lost: shape and size already say it.
