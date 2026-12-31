# Specs

> Status: draft v0.16. How to use the brand, in the same sections as the my-space-base brand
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
| White | `color.white` | Day background, layers and menus |
| Soft | `color.soft` | Day boxes and fields, and what is selected. At night, `color.panel-on-ink` |
| Lit | `color.lit-on-ink` | The black block under the pointer, with Night chosen for all, and nothing else |
| Softer | `color.softer`, `color.softer-on-ink` | A box under the pointer, and the other dates of the selected Opportunity |
| Paper | `color.paper` | Text on night, and nothing else |
| Ink | `color.ink`, `color.panel-on-ink` | Text and blades, night background, and its boxes, fields, layers and menus |
| Grey | `color.muted`, `color.line` and their night pairs | Secondary text, hairlines. Neutral by day |
| Edge | `color.edge`, `color.edge-on-ink` | Pending closing dates in their last week |

- Red is only for the closing date of a pending Opportunity, a week or less away, as text or shape, and for the point of the mark. It means there is still something to do and little time for it.
- An opening, an Event or anything already applied to is never red. Size and the count say it is close.
- Never red: buttons, links, focus, errors, the Feed's Upvotes, decoration.
- Errors use an icon and words. Destructive actions say what they do.
- A view asks for a role: `bg` for the page, `soft` for boxes, selection and fields, `softer` for a box that is only pointed at and for what goes with the selected one, and `panel` for layers and menus.
- What steps back while something else is selected fades towards the background, by day and at night: never below 3:1 for shapes and 4.5:1 for words, also on `softer`, so the red fades less. Never with transparency.
- `npm run check` in `templates/` verifies every text and the focus on `bg`, `panel`, `soft` and `softer`, and every text on `lit` (WCAG 2.2 AA). The tests of the app, in `src/rules/contrast.test.ts`, verify what fades.

## 03 Type

- **Archivo**, wide: names, headlines, counts and buttons. `black` from the heading size up, `bold` below it.
- **Geist**: anything longer than one line.
- **Geist Mono**: dates, times and tags. A date inside a sentence keeps the font of the sentence.
- One `count-xl` per view: the next thing to do.
- Only the wordmark and the "today" tag are in capitals.

## 04 Space and edges

- Square corners everywhere. No shadows: a hairline separates, or a change of surface.
- Buttons, tags and tabs have slanted ends (`cut`), leaning right like the blades.
- One heavy ink block per view at most, from side to side, with one edge slightly tilted. In the Timeline it is the one that speaks, right under the header, with its lower edge cut, so its footer is light, with a hairline. In any other page it is the footer, with its top edge cut. The landing has both: the block belongs to its example.
- With Night chosen for all, the block of the one that speaks has the night panel colour, so that it is still apart from the background.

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
| Passed | Not shown. A quiet link opens its list | Inside the Black Hole, as the same list | - |
| Now | The large star on the line | The Black Hole | Ink |

- The table says how an Opportunity looks when it speaks. At rest, in the Timeline it is only a spike on its next date: Applications go up and Events go down, and the closer the date, the longer the spike. Red, hatched and hollow keep their meaning.
- Images out of the product, where nobody can point at a spike, draw the blades with their names instead.
- At rest, each Opportunity in the Galaxy is only the Star of its next date. Its blade, its thread and the rest of its Stars appear when it is selected.
- The Galaxy is a disc in space, wider than the screen, seen at a slant of about 66 degrees from above, and about 49 on a phone. What is near looks a little larger.
- Behind it there are only the four golden curves, as hairlines, each with the name of its Arm, and the distances that fit, such as "7 days". These words give way to the names of the Stars. The Black Hole is empty and has one thin ring.
- Speed lines are for posts and empty states. Never behind the Timeline, the Galaxy or text to read.

The scale, layout and interaction were tried in the prototypes of the
[Timeline](https://github.com/davd-snchz/techie/issues/10) and the
[Galaxy](https://github.com/davd-snchz/techie/issues/11), the details and the form in
[their own](https://github.com/davd-snchz/techie/issues/18), and the Feed in
[its own](https://github.com/davd-snchz/techie/issues/19).

### Only one speaks

This is the rule of the Timeline on a wide screen. On a phone, the one that speaks first has the same black block, every branch of the Timeline has its words, and in the Galaxy the next eight have their names. In every view, only one has the very large count.

- In the Timeline, an Opportunity that is not selected is only a shape: no name, no number, no date. The scale is always written.
- The panel speaks about one Opportunity: the count, the name, the date, the Category and the place. It keeps its size, and what it says changes with a short fade, or at once with reduced motion.
- The panel of the Timeline is the black block, a night surface with the night pair of each role, red included. Pressing anywhere in it opens the full details. For the keyboard and screen readers that is one link, its name; "See details" is only a sign of it. The website button does only its own job. Under the pointer the whole block gets a little lighter, and nothing is underlined. When a filter leaves nothing, the block says so. The options and the line go under it.
- **Timeline**: with nothing selected, the panel is about the one that speaks first. It only changes when the person selects another spike, never on its own. Pointing at one, focusing it or touching it is what selects it, so there is one selection or none. The other spikes rest half retracted, at 55 % of the length that goes with their date, so the closer one is still the longer. Its own comes out whole, with the blade or burst of its next date at the tip and no box behind it. With nothing selected nothing is faded; while one is selected the others fade, and the urgent ones are still red.
- **Galaxy**: up to eight Stars, the first ones in the order below, have their name and their count with its verb written next to them. A name that does not fit is left out. The first one is always written, even over another Star. There is no preview that changes on its own.
- In the Galaxy, with a mouse, the Star under the pointer speaks too, without selecting it: in a small snippet with the name, the count with its verb and the exact date. The keyboard focus does the same. There is never more than one snippet.
- The panel of the Galaxy only exists while a Star is selected. The other Stars and names fade, but never below a contrast of 3:1 for shapes and 4.5:1 for words, so the red ones fade less. The disc makes room for the panel. The pointer can still bring up the snippet of another one, to compare. Letting go removes the panel.

### Who speaks first

The one whose Next Date has the least time left. Two kinds go after all the others, and only speak first when nothing else is left:

- What is applied to and has only an Application Window. It stays in sight, hollow and with its check, until it closes.
- An Event under way, from the day after it starts, when the Next Date is its end. It says "Under way, ends in 3 days". Something pending that can still be applied to counts by its Application Window, so it keeps its place.

The Timeline and the names of the Galaxy use this same order.

### On a phone

- The Timeline is a blade that runs down the left edge, evenly spaced, with a branch to the right for each date still ahead, in order of time. The closer the date, the longer the branch.
- The one that speaks first is not on the line: it has the black block of a wide screen, from side to side, right under the header and with its lower edge cut. It has its blade or burst, the only very large count, the name, the exact date, the Category, the place and the buttons. It is always about that one, and never fades. With Night chosen for all it is on `panel`, so it is still apart. The filter, today and the link to what has passed go under it, and then the line. When a filter leaves nothing, the block says so.
- Every branch has its words: the time left with its verb, the name and the exact date.
- An Opportunity has one branch for each of its dates, so it can appear twice: "6 days left" and, further down, "Starts in 19 days". The Next Date is in ink, or red if it is urgent; the others are thinner, in grey, and say whose they are. The other dates of the one that speaks first are on the line too. Once applied, a date of its Application Window has no branch if there is an Event.
- At the tip, an Event has its burst and an opening has a hollow star over a hatched branch. A closing date is only the point.
- A branch is a box that starts where the line ends. Touching anywhere in it unfolds it in place, with the Category, the place and the buttons, which do only their own job. Touching it again folds it. "See details" opens the full details. Only one is open at a time.
- The open one is on `soft`. The other dates of the same Opportunity are on `softer` and do not fade. The others fade, never below 3:1 for shapes and 4.5:1 for words, so the red ones fade less. Nothing has a border or is underlined. Under a pointer, a branch is on `softer`, and nothing fades.
- It unfolds in `motion.unfold`, with everything under it moving along, or at once with reduced motion.
- The branches are grouped under "This week" and then by month. An empty stretch of three weeks or more is written down. The one under today counts until the first date of all, also when it is the one in the block.
- What goes after all the others is under a heading of its own, "No rush", at the end.
- One filter: all, pending or applied. There is no scale and no number of Opportunities to choose.
- The Galaxy has its names as on a wide screen, as many as fit. Touching a Star selects it at once and the panel rises from the bottom; touching the background closes it. One finger turns the Galaxy and selects, two change the zoom. Stars cannot be pulled.

### The Timeline answers

`npm run timeline` in `templates/` writes a page to play with. It is the reference for bending and moving.

- **Select**, with a mouse: a spike is selected after 70 ms under the pointer, so that crossing the line does not wake every one on the way, and it stays so when the pointer leaves. While one is selected, those on the way up to the block do not count as long as the pointer moves: it has to stop on one, for 150 ms, to select it. Going along the line is as quick as ever. The line moving under a still pointer selects nothing. Escape goes back to the one that speaks first, and so does an option that leaves out the one selected. Pressing an empty part of the line changes nothing.
- **Come out**: the selected spike comes out with a soft spring, a little beyond its place, while the one before goes back in. It is one drawing, so both can be interrupted with no jump, and it can be bent meanwhile. One at rest can be pointed at from a little further than its tip. With reduced motion all change at once.
- **Open**, with a mouse: a click on a spike opens its details, unless it was the end of a drag. In the example of the landing it only selects it.
- **With a finger**: the first touch selects a spike, and touching the selected one opens its details.
- **Bend**, with a mouse: a spike can be taken by its tip, which selects it at once, and bent sideways, like grass. Its base stays on its date, it bends its neighbours, and its blade hides meanwhile. On letting go, all of them come back with one soft sway. It is still selected, and nothing opens.
- **Move**: dragging anywhere else moves the line through time, and so does turning the wheel over it, softly. At an end of the line the wheel moves the page. The push that reaches the end does not go on with the page: it takes a new one, after a quarter of a second. A gesture that is already sideways and the zoom of the browser are left alone, and in the example of the landing the wheel always moves the page. With reduced motion the line is there at once. A button says how many are further on, and another one goes back to today.
- **Dates**: they are written in a strip of their own under the line, one a week; in days every day has its own, and in months one of every two weeks. The Events go down from under that strip, so no spike crosses a date. After five years no date is written, and what is later stands together there.
- **With a keyboard**: all the spikes are one stop of the Tab key, as in the Galaxy. The arrows go to the next or the previous one in the order of who speaks first, Home and End to the ends. The focus selects, Enter opens the details, and closing them goes back to the same spike. Escape goes back to the one that speaks first.
- **Options**: all, pending or applied; all the Opportunities or only the next 30 or 8; and days, weeks or months. It always opens in weeks: the scale never changes on its own, however full the week is.
- **What has passed**: a quiet link opens the same list as the Black Hole, on a phone too. Marking one as applied there, when its Event is still ahead, brings it back.
- **Days** is for a full week: each day has its weekday and date, and the spikes of one day stand apart, so that each can be pointed at. In weeks and months they stand close together.

### The Galaxy answers

`npm run galaxy` in `templates/` writes a page to play with. It is the reference for turning, pulling and colliding. The rest was tried in the prototype.

- **Distance**: nearly true to time. The days left, divided by the days that fit, to the power of 0.75.
- **Zoom** chooses how much time fits: Week, Month or Year, or anything between them with the wheel, two fingers or the buttons. It moves the Stars along their curves; it does not enlarge the drawing. It always opens in Week.
- **Arms**: each Opportunity is on the Arm of its Category. A Star that would touch another one moves outwards along the curve, a little. Its place is never exact to the day; its words are.
- **Select**: its blade, the rest of its Stars and the thread between them appear. An Event of several days is one Star, and the point of its tail is its end. The thread follows the curve, however much it winds, and is never a straight line. If a date does not fit, the Galaxy moves away until all of them do, and comes back on letting go, unless the person has changed the zoom meanwhile.
- **Black Hole**: pointing at it says how many have passed. A click opens the list of what has passed. Marking one as applied there, when its Event is still ahead, brings its Star back out.
- **Turn**: dragging the background turns the Galaxy and changes its slant.
- **Pull**, with a mouse: a Star can be pulled from its place. A thread ties it to that place, gets thinner as it stretches and has a longest length. On letting go, the Star springs back. Its date never changes.
- **Collide**: a Star that is pulled pushes the others aside. If it goes fast it hits them, gently. Each one goes back on its own thread, with one soft bounce at most.
- **Options**, for the person to play with: all the Opportunities, up to 200, or only the next 30 or 8, 2, 4 or 10 minutes per turn, and lines. The first time: all, 2 minutes and with lines.

### The Galaxy for everyone

Tried in [its own prototype](https://github.com/davd-snchz/techie/issues/21).

- **Without seeing it**: the Timeline is the full equivalent, but the Galaxy can be read too. For a screen reader the drawing is hidden, and in its place there is a list of buttons, one per Opportunity, in the order of who speaks first, with the Black Hole at the end. Each one says the name, the count with its verb and every date. Selecting one says so, and its panel comes next.
- **With a keyboard**: all the Stars are one stop of the Tab key. The arrows go to the next or the previous one, Home and End to the ends, Enter selects and Escape lets go. The focused Star has a ring and its snippet. If it is off the screen, the Galaxy moves away until it can be seen, and comes back on leaving. The Black Hole is the last one of that same stop. Closing a layer leaves the focus on what opened it, and when a Star with the focus goes away, the one that takes its place has it.
- **Stop the turn**: a button with an icon, always in sight next to the zoom, on the landing too. It is remembered. With reduced motion it is not there, because nothing turns.
- **Reduced motion**: the zoom and the selection jump to the result. Dragging still turns the Galaxy, because the person moves it, but Stars cannot be pulled. What passed while the person was away is said in a line under Week, Month and Year: "2 have passed since your last visit". A screen reader hears that line with motion too.
- **How many**: 200 pending or applied Opportunities. With more, the first 200 are drawn, and a line says how many there are and leads to the Timeline.
- **How smooth**: 60 frames a second, and never under 30 while it is touched. The reference phone is a Samsung Galaxy A51 with an up-to-date Chrome.
- **When it cannot keep up** it drops things in this order, without saying so: sharpness, the collisions between Stars, and last the turn. Never the Stars, the names or the red. The first two go below 45 frames a second, and the turn only below 28, because a browser may limit a page to 30 to save battery. It takes some seconds of slow frames, and what is dropped does not come back until the Galaxy is opened again, so nothing flickers. Asking for the turn with its button tries it again.
- **At rest**: when nothing changes, nothing is drawn again. In a hidden tab it stops.

### The details and the form

One layer in the centre, over the view it was opened from. On a phone it fills the screen. Reading and editing look alike: words on the left, a calendar on the right, or below on a phone.
It is day or night like the view under it, so over the Galaxy it is night by default. Opened from its own address, it is over the Timeline, and the address that it has over the Galaxy opens it there.
The list of what has passed, over the Timeline or the Galaxy, and the one of the discarded ones do the same: what is opened from them has an address over the list, which stays under it. Closing it goes back to the list, also after editing it, with the focus on the same one, or at the start of the list if it is no longer there.

- **Calendar**: two months, or one on a phone, with arrows. It opens on the month of the Next Date. The days of the Application Window are a grey band, the closing date is a black point, or red if it is urgent, and each day of the Event is a burst. A key says so in words, and the dates are always written too.
- **Details**: the title, the very large count, every date, the website, the Category, the place, where it came from and the description. At the foot, the Status as three tabs, "Edit" as the main button, and "More" with Duplicate, the Feed button and Delete. The website is a link that shows its domain.
- **Form**: first the title and four dates: Opens, Closes, Starts, Ends. Closes is chosen at the beginning. A date is picked on the calendar, which is always in sight, or typed. Its time is added only if wanted, and the time zone appears with it.
- With a mouse or a trackpad the form opens with the cursor in the title, also in a narrow window. On a phone or a tablet, held in any way, it opens with no field in focus, so that the keyboard hides nothing: the focus is on the button that closes the layer. Saving with something missing leads to that field everywhere.
- The link, the Category, the mode, the place and the description are under "More details", folded when adding from nothing.
- **Preview of a Post**: publishing and adding from the Feed use the same form, filled in and with "More details" open. A line at the top says that it will be public, or that it is the person's own copy.
- **Warnings** are written next to what they are about, with a calendar icon, and never prevent saving. **Errors** have the look of any field error. On trying to save, what is missing is also written above the button, and the form moves to the first one.

### The Feed

- **Wide**: one column. Each Post has its Upvotes on the left, then its title, the time left with the exact date, its blade or burst, the Category, the place, the domain of its link, and its author with the date of publication. "Add" and "More" are on the right. A Post that is not open never has the very large count.
- **Phone**: thin rows, with the Upvotes as a number, the title and the time left. "Add", the Upvote and "More" appear on opening one.
- **Open**: on any screen, pressing a Post opens it in place, and only one is open: the very large count, every date, the facts, the description cut at five lines, its website and "Read it all", which opens its own page. No button of a Post is the main one, which is "Publish". Pressing it again or Escape closes it. The one that is pressed stays where it is on the screen, though the one above it closes.
- **The whole Post is one box**, a little wider than its words. Pointing at it gives it `softer` and fades nothing. Open, it has `soft`, with no border, and the others fade. The title is never underlined. The Upvote, "Add", "More" and the website neither open nor close it.
- **Coming back** from a Post, from adding or from signing in, the list is as it was, with the same one open. With no JavaScript, or in another tab, the title leads to the Post's own page.
- **Its own page**: the title, the author and the dates of publication and editing, the very large count, the blade or burst, every date, the description, and the link in a box with its domain. On a phone, "Add", the Upvote and "More" stay at the bottom.
- **Red**: a Post counts as pending, so its closing date is red in its last week. If the person's own copy is applied or discarded, it is ink. So is that of an Opportunity of theirs that they are going to publish, in the list and in the preview.
- **Order**: two tabs, Newest and Most voted. Next to them, the search and the filters by Category and mode. The modes are In person and Online, and what is both is in each. Twenty Posts, and a button for twenty more.
- **Upvote**: the number changes at once and the button fills with ink. The list never moves because of it: the order is worked out again only on loading, sorting, searching or filtering. On one's own Post it is a number, not a button.
- **Already added**: "Already in your Timeline" with a check replaces "Add", and opens the copy. In the rows of a phone, only the check.
- **Publish and add** use the form above, in its layer. Afterwards, adding leaves the person where they were; publishing goes to Newest, with the new Post first.
- **Duplicates**: a line at the top of the form says so and leads to the link. The detail is under the link: when publishing, the other Post with its Upvote; when adding, the person's own one, with a way to see it.
- **Report** is under "More", asks for a reason, and then says "You already reported it" where "More" was. One's own Post has none.
- **What the Administrator did** is a Notice: a box at the top of "My Posts", with the bin, the title, the reason where to write if they do not agree, and "Understood", which closes it. It never says that someone reported the Post. A block is the same box with its own icon, and says what the account can and cannot do.
- **Rules of the Feed** is a page of its own, for anyone: what can be published, what is deleted, who decides and where to write if someone does not agree. The form links to it under "Publish", in another tab, and so does the privacy page.
- **Reports**, for the Administrator, is a page of Settings with a box for each reported Post: what anyone can read of it, how many Reports there are for each reason, what was written in them, and whether they are from before its last edit. It never says whose they are. "Delete Post" asks first, with the reason that its author will read; "Block account" is between them and does not ask, because it can be undone; it is not there for whoever is also the Administrator. "Dismiss" is quiet. Under them, the blocked accounts, each with its Public Name, since when, how many Posts it has hidden and "Unblock".
- **Edited** is said next to the author: "edited on 26 Dec".
- **Passed**: the page says so at the top, in grey, with no "Add" and with the Upvote disabled.
- **Hidden by a block**: for anyone else the page only says that it is not available. Its author sees it, with a grey line that says so, and can only delete it. In "My Posts" all of theirs are under "Hidden". A copy of it cannot be published either: instead of a button, a sentence says why, and never that anybody is blocked.
- **While blocked**, a person sees no "Publish", "Edit" or "Report", and an Upvote is a number. "Add" stays.
- **Empty**: "Nothing has been published yet", with speed lines and "Publish", is not the same as "Nothing matches", with a button that clears the search and the filters.
- **Without an account** everything can be read. Upvoting, adding or reporting asks to sign in and then goes on with it.
- **My Posts** is next to "Publish", and on a phone inside Account.
- **Arriving from a link**: without an account, the page of a Post has one quiet line saying what Techie is, which leads to the landing. It is the first thing under the header, small and in grey. Nothing ever covers the Post.

### The landing

What a visitor without an account finds first. It was agreed in
[its own ticket](https://github.com/davd-snchz/techie/issues/20) and has no drawing yet.

- **Order**: the line of the brand, what Techie is for, the buttons and the example Timeline, already in sight without scrolling; the example Galaxy, at night; your AI; the Feed; the buttons again, with privacy and language at the foot. No testimonials, user numbers or prices.
- **Addresses**: `/en` and `/es`. The front page leads a visitor to the one of their language. Whoever opens the other one goes on in it, unless they had chosen a language. With an account it is always in the language of the account.
- **Buttons**: "Get started" is the main one, with "See the Feed" outlined beside it. "Sign in" is quiet, at the top right. "Get started" and "Sign in" lead to the same screen.
- **Examples**: the real views with invented Opportunities, the same ones in both. They say that they are an example, and their dates are counted from today. They can be pointed at and selected, never edited or saved. The example Timeline has the same black block, but it has no details to open, so neither the block nor the name leads anywhere or answers to the pointer. On a phone, the words that say that it is an example go over the block, to be in sight.
- **The Feed**: its words beside three invented Posts, from the same examples, with their time left and their shape. They say that they are an example. They have no author and no Upvotes, so as not to make up people, and none is red. Real Posts never come here: nobody reviews them before they are published.
- **Scrolling comes first**: the wheel and a vertical finger always move the page. The Galaxy turns by dragging with a mouse or with a horizontal finger, and its zoom only has buttons. The Galaxy is drawn when it is about to be seen, turns only while it is in sight, and a link that appears with the keyboard skips it. The Timeline follows the same rule. On a phone it shows only a few branches.
- **The example Galaxy** goes from one side of the screen to the other, with its words over it and four fifths of the screen for the drawing. It is at night, unless the person has chosen Day for all. Its options are not there, and nothing that is chosen in it is remembered, not even that the turn is stopped. The Black Hole says that nothing has passed, and does not open. Without JavaScript the whole part is left out.
- **Your AI**: a drawn example beside the words: a screenshot of an invented scholarship, the message "Add it to Techie" and the Opportunity in the Timeline. The scholarship is one of the same examples, so its date is the one of the example Timeline, and it is not red. The screenshot looks like no real page, with no logo and no organization, and nothing imitates an assistant. "MCP" is written small. Only assistants that have been tried are named: today, Claude. It says that the AI can see, create and edit, but not delete or publish.
- **Nothing is announced before it works**: a part appears on the landing when it exists in the product.
- **With a session**, the front page is the person's own Timeline. The landing stays at its own address, linked from Settings as "What Techie is", with "Go to your Timeline" instead of "Get started".

### An empty start

- **Timeline**: the empty message, "Add" as the main button, and two quiet ways out: "Look at the Feed" and "Connect your AI". No tour and no example data. It goes away with the first Opportunity.
- **Galaxy**: the Black Hole and the four curves, turning, with the same message and "Add" only.

## 06 Interface

The elements and views are drawn as real HTML in [`templates/ui/`](templates/ui/). `npm run ui`
writes a page with all of them, by day and at night, wide and on a phone.

- **Buttons**: one main button per view, solid ink. The "Add" of the navigation does not count. The others are outlined, or quiet when they delete. 44 px at least.
- **States**: hover makes the edge of a button heavier; the black block of the Timeline gets a little lighter, `panel`, or `lit` with Night chosen for all; a box that is pointed at has `softer` and one that is selected `soft`, with no border and nothing underlined, and the others fade when one is selected. Focus adds an outline (`border.focus`) 3 px away, or closer where there is no room, as in the days of the calendar, a menu or the bar of a phone, loading turns a star, disabled is dashed.
- **Fields and boxes**: `soft`, square, so that they stand out from the page and from a layer. A field has its label above. An error is a heavy lower edge, an icon and how to fix it.
- **Deleting** is never red. It has the bin, says what it deletes and asks first, because it is permanent. Undo is only for changes of Status.
- **Icons**: solid, on a 24 px grid, with cut ends. An icon alone always has a name for screen readers.
- **Category**: eight fixed ones, each with its icon and its name.
- **Day or night** is chosen only in Settings: By view, Day or Night. By view is the default: day for the Timeline, the Feed and everything else, night for the Galaxy. It does not follow the theme of the device. No view has a switch of its own.
- **Navigation**: Timeline, Galaxy, Feed. The current one has a blade under it. On a phone, a bar at the bottom with Add in the centre.
- **Header**: it stays at the top of every page that scrolls, for a visitor too, and never hides on scrolling. It has the background of its surface and a hairline under it, and is 60 px high, or 56 on a phone. What gets the focus, or an anchor, stops under it, and layers and menus open over it. The Galaxy does not scroll, and its header has neither the line nor that height.
- **Navigation without an account**: only the mark, which leads to the landing, the Feed and "Sign in". On a phone they are at the top, with no bar at the bottom.
- **Layers** (publish, add, report) sit in the centre, or rise from the bottom on a phone.
- **A number never goes without its verb**: "Opens in 12 days", not "12 days".
- "Continue with Google" follows [Google's own rules](https://developers.google.com/identity/branding-guidelines) and not the brand, checked in December 2026: its light theme, its logo, its font and its round corners, with the values in `google.button` of `tokens.json`. It is 44 px high, above the email.

### Drawings to update

`templates/` still draws some things as they were in v0.6. Where they differ, this file wins:

- The Galaxy as it was before its prototype: logarithmic distance, less slant, a preview with its bar, a panel at rest, and no names, Arms or Week, Month and Year.
- The white or black switch in the Timeline and the Galaxy, and "Auto" in Settings.
- Something applied to that has only an Application Window, in order with the rest instead of after them.
- An Event under way goes last from the day it starts, instead of the day after.
- The Timeline on a phone, with nameless spikes and a panel, instead of branches with words.
- The Timeline on a wide screen without the scale of days, and with the spikes of the Events crossing the dates written under the line. Those dates must stay clear.
- The one that speaks on a wide screen, as a plain panel instead of the black block from side to side, and pointing at a spike as something apart from selecting it.
- The details and the form as two pages, instead of one layer with a calendar.
- The Feed on a phone, with the whole Post in the list instead of thin rows.
- The person's own Post with a disabled Upvote button, and "My Posts" away from "Publish".
- Publishing as a page, with the duplicate at one side.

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

- The `og` of each language is also in `assets/`, written by `npm run previews`. It is the preview of every page, a Post too: its title goes as text and never in the image, because whoever shows a link keeps the image after the Post is deleted or hidden.

## Motion

- The Galaxy turns once every two minutes. While a Star is selected, pulled or under the pointer it slows down to a seventh, without stopping.
- The swallow plays once when an Opportunity passes: the star follows its curve, stretches towards the Black Hole and falls in. What passed while the person was away is swallowed when they come back to the Galaxy, once.
- Several fall one after another. Those that nobody saw pass start close to the Black Hole, on their Arms. A Star that falls is never red, because its date has passed.
- With reduced motion everything is still, a swallowed Star simply disappears and a line says how many have passed. Nothing is lost: shape and size already say it.
