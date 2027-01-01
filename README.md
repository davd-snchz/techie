# Techie

Techie shows what a person has to do next, and how much time is left to do it.

The words of the project are in [`GLOSSARY.md`](GLOSSARY.md), the decisions in [`docs/adr/`](docs/adr/) and the brand in [`brand/`](brand/).

## Start it

With Docker:

```sh
docker compose up --build --watch
```

- Techie: <http://localhost:3210>. `/health` answers 200 only if the database answers too.
- Every email it sends, such as the codes to sign in: <http://localhost:8125>. None leaves the computer.
- Changes in `src/`, `messages/` and `brand/` show at once. After adding a migration, run the command again.
- The ports can be changed in `.env` (see [`.env.example`](.env.example)). Each worktree has its own containers and data, so two of them only need different ports.
- Signing in with Google is only offered with a client of your own. Create it in [Google Cloud](https://console.cloud.google.com/auth/clients) as a **Web application**, with the redirect URI `http://localhost:3210/api/auth/callback/google` (and your port, if you change it), and write both values in `.env`. The tests use a pretend Google and need nothing.
- `docker compose down` stops it, and with `--volumes` it also forgets the data.

Development uses only invented data. Never copy real data into it.

## Work on it

With Node 26 and Docker, once: `npm ci` and `npx playwright install chromium`.

| Command | What it does |
|---|---|
| `npm run check` | Every check below, at the same time where they share nothing. Run it before handing work over |
| `npm run types` | TypeScript |
| `npm run lint` | ESLint and Stylelint, with the rules of the layers, the clock and the colours |
| `npm run test:rules` | Rules, with no database |
| `npm run test:operations` | Operations, on a real Postgres that it starts and removes |
| `npm run test:browser` | Builds the app and visits it with Playwright, over another Postgres of its own |
| `npm run measure` | Serves the Galaxy to a phone, to see how smooth it is: [below](#measure-the-galaxy-on-a-phone) |
| `npm run db:generate -- --name=<what-changes>` | Writes the migration after a change in `src/database/schema.ts`. Read the SQL before committing it |

The tests choose free ports and do not need Compose, so several worktrees can run them at once. GitHub Actions runs the same commands on each pull request and on `main`.

When a change carries a migration, Actions also runs the operation tests of the previous version over the new database. To do it here: `scripts/test-previous-version.sh origin/main`.

### Measure the Galaxy on a phone

1. `npm run measure` on the computer, and wait for the address that it writes, such as `http://192.168.1.20:3230/measure`. It builds what production runs, over the same `.next/` as `npm run check`, so not both at once. `PORT` changes the port.
2. Open that address on the phone, on the same Wi-Fi, charged and without battery saving.
3. It has 200 invented Opportunities, and the numbers under Week, Month and Year are frames a second: in the last second, usually, and in the slowest second. `longest` is the slowest single frame. "At rest" is without a finger on the screen, while it turns, and "Touched" with one. The first second after loading does not count.
4. In Week, and then in Year: a minute without touching it, half a minute turning it with a finger, and half a minute with two, closer and further. "Dropped" says what it has given up. Reload the page to start afresh.
5. Ctrl+C on the computer.

The page is `src/app/measure/page.measure.tsx`, a name that only this build takes for a page (see `next.config.ts`), so production does not have it. It needs neither Docker nor a database, and nobody can sign in there.

## Deploy it

Each commit of `main` that passes every check leaves an image in GHCR, and `production/deploy <commit>` puts it in production. [`production/README.md`](production/README.md) says how, how to install Techie on a new computer, how its backups are made, rehearsed and restored, how it warns when something fails, and how soon to update.

Before opening a version to people, go through [`docs/before-opening.md`](docs/before-opening.md): what the automatic tests cannot see.

## Where things go

| Folder | What it holds |
|---|---|
| `src/rules/` | Pure functions. The moment and the time zone are given to them |
| `src/operations/` | Everything a person can do. They are given the database, who is asking and, if they need it, the moment |
| `src/mcp/` | What a Connected AI finds at `/mcp`: its tools, over the same operations, and what they answer |
| `src/app/` | Edges: pages and addresses. They hold no rules |
| `src/auth/` | Better Auth as Techie sets it up. The edges only pass it to the operations |
| `src/mail/` | The emails that leave, over SMTP |
| `src/jobs/` | What Techie does by itself once a day. It runs in its own container, with `npm run jobs` |
| `src/proxy.ts` | Runs before each page: renews the session, and notes that the account is used |
| `src/server.ts` | Serves the built app, and says which IP each visitor has. `next dev` does not use it |
| `src/clock.ts` | The only place that asks what time it is, for the edges. `TECHIE_NOW` stops it at a moment |
| `src/instrumentation.ts` | Next.js tells it each error of a page or an action |
| `src/server-error.ts` | Leaves a sign of an error, for the alerts of production, and says it in the logs with nothing personal |
| `src/public-url.ts` | The address people open, from `PUBLIC_URL`, for the links that leave Techie |
| `src/database/`, `migrations/` | The tables, and the reviewed SQL that creates them |
| `src/i18n/`, `messages/` | The languages, and the words of each one |
| `src/brand/tokens.ts` | Offers `brand/tokens.json` as CSS variables: `var(--space-4)`, `var(--role-text)` |
| `production/` | What runs Techie for real: its Compose file, `deploy`, `backup/`, which makes the encrypted copies, `alerts/`, which tells when something fails, and `recover` |
| `scripts/` | What is run by hand or on starting: the migrations, which of them are waiting, the mark of the Administrator, what measures the Galaxy, the tests of a previous version and the scan of the images |
| `tests/` | The browser tests, and what the tests share. The others are next to what they test, except those that need a database: they are in `src/operations/` or `src/mcp/`, whatever they test |

- **Colours** are asked for by role. `data-surface="day"` or `data-surface="night"` on an element gives the roles inside it their values.
- **A private page** starts with `await personOrSignIn()`, in `src/app/person.ts`: without a session it leads to sign-in and then back. A page for everyone asks `currentPerson()`.
- **The addresses of Better Auth** are closed: Techie calls it from its operations. Under `/api/auth/` there are only the way back from Google and the ones that connect an AI, each with its own `route.ts`. `tests/browser/google.spec.ts` proves that the others do not exist.
- **A Connected AI** has a row in `oauth_consent`, with its last use. `connectionOf()`, in `src/operations/connections.ts`, looks at it on every call, so `disconnect()`, in `disconnect.ts`, cuts the access at once. `connections.ts` is the only operation that reads requests and writes answers of HTTP, because Better Auth only speaks that way with the programs. The daily job `unused connections` cleans up. Accepting one needs `signedInRecently()`, as deleting the account does.
- **A tool** for the AIs goes in `src/mcp/tools.ts`, inside `counted()`, and calls the same operation as the web. What people wrote goes inside `text` in its answer. `Ai`, in `tests/operations/ai.ts`, connects and calls `/mcp` as the official clients do.
- **A change of an AI** goes through `updateFromAi()`, in `src/operations/update-from-ai.ts`. It is stopped by what stops one that creates, but only if the change brings it: `readChanges()` and `warningsBrought()`, in `src/rules/`, tell what is new from what was already there. In its fields, `null` removes; in those of creating, it is nothing.
- **Which AI added or last edited** an Opportunity is a copy of its name and the moment, so it stays after disconnecting it and after the person edits by hand.
- **What a person chose** in Settings comes with `currentPerson()`. Their `timeZone` is the only one for their dates; the one of the browser is only for whoever has no account. `surfaceOf(person.dayOrNight, 'night')` says how a view that is its own by night is drawn.
- **An Opportunity** opens in a `Layer`, `src/app/ui/layer.tsx`, at its own address. The pages in `src/app/(timeline)/` share the view under it, which is their layout.
- **Over the Galaxy**, the same pages have the same addresses under `/galaxy`: each is one line in `src/app/galaxy/` that takes the page of `src/app/(timeline)/`. `viewAsked()` says on the server which view is under, `over(view, path)` gives an address over it, and `useOver()` does both in the browser. A link or a `redirect` from one layer to another goes through them. The lists of what has passed, `/passed` and `/galaxy/passed`, and of the discarded ones, `/settings/discarded`, work the same way: each is a layout that stays under what is opened from it, and `useKeptFocus()` takes the focus back to its place.
- **The Galaxy** is drawn from `scene.ts`, which works out what is seen, by `paint.ts`. `sky.ts` holds what changes over time: what fits, where the disc is and which Star is selected. What is beside the canvas, such as the panel, covers it: nothing is written there. What appears with a selected Star comes from `alongTheArm()`, in `src/rules/galaxy-thread.ts`.
- **What the Black Hole swallows** comes from `passedSinceVisit()`, in `src/operations/galaxy-visit.ts`: what has passed since `user.lastGalaxyVisitAt`, which every device shares. `followPassing()`, in `src/app/galaxy/passing.ts`, decides when the browser asks: when the person comes, when they come back to the tab and when the next one passes, with one timer. A visit counts once all of them have fallen, with nothing over the Galaxy. What another device has already seen fall leaves an open Galaxy without falling: the page is asked for again when the moment of its next one has come.
- **What moves in the Galaxy**: how fast it turns comes from `src/rules/galaxy-turn.ts`, and how a Star is pulled, pushes and springs back from `swing()`, in `src/rules/galaxy-pull.ts`. `gestures.ts` decides whether the hand presses, pulls, turns or zooms. `sky.ts` asks for frames only while something moves: whatever starts to move calls `wake()`, and says in `advance()` until when. While it turns, the words keep their place with `spare` and `before`.
- **What the Galaxy drops** when it cannot keep up comes from `keepUp()`, in `src/rules/galaxy-smooth.ts`, which `sky.ts` tells how long each frame took. It starts to look again after loading or a hidden tab, and nothing that it drops comes back by itself. While a hand turns the Galaxy the frames go on, with nothing drawn if nothing changes, only to be measured.
- **The Galaxy without seeing it** is `star-list.tsx`: a button for each Star that is drawn, in the same order, and the Black Hole. It is what gets the focus, and `sky.focus()` draws the ring and the snippet of whatever has it. The list knows nothing of what moves, so it costs nothing in each frame. `useKeptFocus()` takes the focus back to what opened a layer, and to the list when what had it goes away. `ringDrawn()`, in `tests/browser/canvas.ts`, says where the ring is.
- **In a browser test the Galaxy never rests** by itself: `stopTheTurn()`, in `tests/browser/canvas.ts`, and then `atRest()`. To let minutes go by, `page.clock`, as in `galaxy-turn.spec.ts`.
- **A box, a field, and what is selected** have `--role-soft`. A box that is only pointed at, and what goes with the selected one, have `--role-softer`. Layers and menus have `--role-panel`, and so does the black block, under the pointer or with Night chosen for all.
- **What fades** while something else is selected takes `--role-faded-shape-text` for a shape and `--role-faded-words-text` for words, and the same with `text-muted` and `urgent`. In a list, the classes `faded` and `shape` of `src/app/ui/faded.module.css` do it. They can be read on `--role-bg` and on `--role-softer`, but not on `--role-soft`. They come from `fadedOn()`, in `src/rules/contrast.ts`, which the Galaxy uses too, over its background alone. Never `opacity`: it goes below the contrast.
- **The calendar** of the form and of the details is one, `calendar.tsx`, next to them. It draws what `marksOn()`, in `src/rules/calendar.ts`, says of each day.
- **What looks odd** in an Opportunity comes from `warningsAbout()`, in `src/rules/warnings.ts`, as a field and a code with no sentences. It never prevents saving. A possible duplicate is looked for only when it is given `others`, from `comparableOpportunities()`: only for what enters a Timeline. `comparableLink()` compares only links.
- **The Feed** is `src/app/feed/` over `src/operations/feed.ts`. A `Post` that leaves an operation has only what anyone may read: it is written field by field, and a test names them all. `lastDayOf()` lets Postgres leave out what has passed everywhere, and `isAhead()`, in `src/rules/post.ts`, decides for the zone of whoever looks. Without an account only the browser knows that zone: `useViewer()` gives it, or nothing while the server draws the page.
- **What is looked for in the Feed** is in its address, with the order: `readFeedSearch()` and `addressOfFeed()`, in `src/rules/feed-search.ts`. Postgres keeps what a Post is searched by in `post.searchable`, with no code to keep it up to date, and `currentPosts()`, in `src/operations/feed.ts`, says how a search stays fast.
- **By Upvotes** the Feed has a query of its own, `mostVotedPosts()`. Its order changes while someone reads, so the browser says which Posts it already has and not only which was the last: `alreadyHad()`, in `src/rules/feed-page.ts`.
- **An Upvote** is a row of `upvote`, and only `setUpvote()`, in `src/operations/upvotes.ts`, gives it or takes it back. `post.upvotes` is how many of them count: the triggers of the migrations `upvotes` and `block` change it, whoever writes or deletes the rows, so no code does. Whatever locks several rows goes in the same order: people, Posts and then their Upvotes and Opportunities. After one, no page is drawn again, or the list would move: `upvotes-said.ts`, in `src/app/feed/`, keeps the number for going Back.
- **What a visitor presses** goes on after signing in. Adding, reporting and publishing only open something, so the address where they lead is enough. An Upvote is given, so it must have been pressed: the form of `UpvoteButton` leaves a secret in the browser, in the cookie `asked`, and leads to sign-in with a ticket in `next` that only works with that secret, for 30 minutes: see `src/operations/asked-upvote.ts`. `arrive()`, in `src/app/sign-in/arrive.ts`, gives it when the session opens and forgets the secret, whoever signs in and wherever they were going. Whatever opens a session ends there. No address gives an Upvote by itself, and nothing of this is in the database.
- **Coming back to a Post of the Feed** after signing in, `sought` of `post-list.tsx` says which one, and the browser asks for the pages until it. Which one was open comes from `open-in-tab.ts`, which keeps it for that tab, because signing in with Google leaves Techie. `OnlyComingBack`, in `Shell`, forgets it in the first page after signing in, so only the list that they come back to takes it.
- **What is published** goes through `readPost()`, which is `readOpportunity()` and not having passed. `reasonNotToPublish()` locks the account, so the limit of a day holds with several at once. Whatever deletes a Post does it with `deleteForGood()`, which leaves its moment in `deleted_post`, so that deleting makes no room for more.
- **What is added from the Feed** goes through `addPost()`, in `src/operations/add-post.ts`: one copy per Post and person, also with several requests at once. `copiesOf()` says what whoever looks has of each Post. A copy remembers its Post in `post_id`, which goes away with it, and never its author.
- **Text that came from the Feed** is `text_from_feed` for good, however much it is edited, and so are its duplicates: `written()`, in `src/mcp/results.ts`, tells an AI that it is only data.
- **How long the list of the Feed is**, and which Post is open, is remembered by `post-list.tsx` in the browser for coming back from a Post, or from adding or reporting one. How one opens in place is `use-open-post.ts`. Going to the Feed again starts afresh. What changes which Posts are in the list goes in its address, which has to be the same.
- **What is reported** goes through `reportPost()`, in `src/operations/reports.ts`. `post.edits` counts the changes of a Post, and says whether what someone saw is still what it says: a Report is of a version, a dismissal too, and only a later one can be reported again. A Report never leaves an operation with who made it, and nothing tells an author that there is one.
- **What the Administrator does** is in `src/operations/administrator.ts`. Each operation looks at the mark, `user.administrator`, and says to anyone else that there is nothing. Its page, `src/app/administrator/`, is served by `src/app/settings/[page]/`, which answers to anyone else what it answers for an address that does not exist. Its words, `Reports` in `messages/`, are only sent to the browser of the Administrator. The command `scripts/administrator.ts` is the only thing that writes the mark. In development: `docker compose exec app node scripts/administrator.ts give <email>`.
- **A blocked account** has `user.blocked_at`, and only `setBlocked()`, in `src/operations/block.ts`, writes it. Whatever reads Posts for others leaves out the hidden ones with `notHidden`, and `postsFor()`, in `src/operations/feed.ts`, gives them only to their author. A hidden one still stops its copies from being published, so `originalOf()` says that it is hidden. Whatever a blocked person cannot do locks their account before looking at `isBlocked()`, so that nothing on its way gets round it. The pages ask `amBlocked()`, in `src/app/feed/own-block.ts`, only not to offer it.
- **What waits for the Administrator** is counted only by `postsWaiting()`, in `src/operations/administrator.ts`, for Settings and for the summary that `jobs` sends, `src/operations/reports-summary.ts`. Its link goes through sign-in, because without a session the list does not exist.
- **What the Administrator did** is told to its author by a Notice, a row of `notice`, at the top of "My Posts", until they close it. A block is told there too, but from their account, and only while it lasts.
- **What deletes something for good** asks first with `DeleteQuestion`, in `src/app/ui/delete-question.tsx`.
- **A link that a person wrote** has `rel={writtenByPeople}`, from `src/app/ui/web-link.tsx`, when others can see it.
- **What can be done** in a layer goes in its `foot`, which stays in sight.
- **The Status** changes with `saveStatus`, for `useActionState`, and `StatusChange` says what changed and offers to undo it. Both are in `src/app/(timeline)/opportunities/status-change.tsx`.
- **An icon** is `<Icon name="edit" />`, in `src/app/ui/icons.tsx`, copied from `brand/templates/ui/icons.mjs`.
- **Next Date, Urgent and Passed** come from `standing()` and `datesOf()`, in `src/rules/next-date.ts`. They are never stored.
- **A date** is a whole day or has a time with its time zone, as `ExactDate` in `src/rules/opportunity.ts` says. `convert()` and `momentOf()`, in `src/rules/exact-date.ts`, say what it is for a person, and `compareDates()` which of two comes first. "Anywhere on Earth" is kept as `Etc/GMT+12`.
- **Who speaks first**, and the order of the rest, comes from `inOrder()`, in `src/rules/who-speaks-first.ts`. The Timeline and the Galaxy share it.
- **What has passed** is one list, `WhatHasPassed`, in `src/app/(timeline)/passed/`. `PassedLink` is the quiet link of the Timeline, and in the Galaxy the Black Hole opens it. What is in it, and in which order, comes from `whatPassed()`, in `src/rules/passed.ts`.
- **The Timeline of a phone** takes its branches from `branchesOf()` and its groups from `inGroups()`, in `src/rules/branches.ts`. The server works out the dates; the browser only filters and groups them.
- **The black block** of the one that speaks is `Block`, in `src/app/(timeline)/block.tsx`. `Title` and `Ways` with `inBlock` make all of it lead to the details, and what fades when another one speaks has the class `said` and a `key`. The Timeline, whose only heavy block it is, gives `lightFoot` to its `Shell`; the landing, where it belongs to the example, does not.
- **The Timeline of a wide screen** takes its measures from `rulerOf()` and its spikes from `plant()`, in `src/rules/spikes.ts`, how they bend from `src/rules/bend.ts` and how they come out from `src/rules/grow.ts`. `spike-shape.tsx` draws a spike as it is once it has arrived; `use-bend.ts` bends it and takes it out or back in, without React, and runs only while something moves. `wide-timeline.tsx` keeps the only selection there is, and `use-pointing.ts` says when the mouse means to select: it follows the pointer all over the page, so that nothing is selected by what moves under it, and `src/rules/heading.ts` tells it when the pointer is on its way up to the block. `use-wheel.ts` moves the line with the wheel: where to, and when the page goes instead, comes from `wheelLeads()`, in `src/rules/wheel.ts`. `inPage` leaves the wheel to the page, as in the landing.
- **A Timeline left open** is asked for again when its day ends, and when the person comes back to it later: `NewDay`, in `src/app/(timeline)/new-day.tsx`.
- **What a browser remembers** of a view is a cookie, through `keptOptions()`, in `src/app/use-kept-options.ts`, so that the server already sends what was chosen and nothing jumps. The scale and the zoom are not remembered.
- **The landing** is `src/app/landing/`, at one address per language, `landingPath()`: `src/app/en/` and `src/app/es/`. `/` leads a visitor there. A part is added in `landing.tsx` when what it is about exists.
- **The invented Opportunities** of the landing come from `exampleOpportunities()`, in `src/rules/example.ts`, dated from today, with their words in `FirstPage.examples`. `invented` in what a view is given takes away what leads to the details.
- **The example Galaxy** of the landing is the real one: `GalaxyView`, in `src/app/galaxy/galaxy-view.tsx`, holds nothing that is only of a person's own, which `galaxy.tsx` adds. `inPage` lets the page go first: the wheel, a vertical finger and a pinch are for it. `when-seen.tsx` asks for its code only when it is about to be seen, so nothing that is always on the landing may import from `src/app/galaxy/`.
- **Your AI on the landing**, `ai-part.tsx`, is a drawing made of words, with one of the invented Opportunities, so it needs no other text for whoever does not see it. An assistant is named there, in `FirstPage.yourAi.small`, once it has been tried with its real client.
- **The Feed on the landing**, `feed-part.tsx`, shows invented Posts and never real ones, because nobody reviews what people write before it is published. They have no author and no Upvotes.
- **The preview of a shared link** comes from `described()`, in `src/app/preview.ts`, with the title and the description of the page. Its image is one for each language, drawn beforehand by `npm run previews` in `brand/templates/`. A Post adds only its title: whoever shows a link keeps its image after the Post is deleted or hidden.
- **How long is left**, in words and with its verb, is `TimeLeftInWords`, in `src/app/ui/time-left.tsx`. `TimeLeft` is the very large count.
- **The navigation** is in `src/app/navigation.tsx`, and a page has it when it gives `at` to its `Shell`. A view is added there when it exists.
- **After a change** to the Opportunities, its action calls `revalidatePath('/', 'layout')`. Without it, the Timeline under the layer stays as it was.
- **A table that holds something of a person** points at `user` with `onDelete: 'cascade'`, so deleting the account reaches it, and is added to `everything` in `src/operations/personal-data.ts`, so the download has it. Its columns come by themselves; only a secret is left out by name. The tests of that file fail until both are done and `everythingOf()` gives the table a row. If it changes what Techie keeps or who sees it, the words of `src/app/privacy/` change too. It speaks of the backups only with `BACKUPS`, which `production/compose.yaml` gives when there are.
- **An operation test** starts with `await createTestAuth()`, or with `await createTestDatabase()` if nobody signs in: an empty, migrated database that no other test sees. A `Visitor`, in `tests/operations/visitor.ts`, signs in and keeps cookies like a browser, and an `Ai`, in `tests/operations/ai.ts`, connects to an account.
- **What changes who can get into an account**, or closes its sessions, goes through `onOwnAccount`, in `src/operations/own-account.ts`, so that two at once leave one result. Only signing in does not, because there is no session yet: `joinGoogle` and `stillOpens` look at the account by themselves. An open session may be stolen, so changing a way in also needs a `Purpose` of its own in `src/operations/proof.ts`.
- **A daily job** is one more line in `daily`, in `src/jobs/main.ts`. It may be repeated or miss a day, so its operation must do nothing twice.
- **A use of an account** that does not come through `src/proxy.ts` calls `noteUse`, in `src/operations/unused-accounts.ts`: otherwise the account is deleted after 24 months.
- **What fails and is caught**, so that Next.js does not see it, calls `reportServerError()`, in `src/server-error.ts`, if David should know: it writes a line in the logs, and an alert leaves, at most once a day. `noteServerError()` is only the alert, for who has already written the line. The tools of the AIs go through it in `counted()`, and the addresses of Better Auth in `answerOf()`. The logs say what failed and never whose data it was: `src/database/query-failed.ts` and `logs.test.ts` see to the queries.
- **An email** that leaves counts in the ones of the day: see `src/operations/email-quota.ts`. One that Techie sends by itself asks for its place with `takeEmailThatWaits()`, which gives way to the codes.
- **The IP of a visitor** is in the header `visitorIpHeader`, of `src/rules/visitor-ip.ts`. No other header can be believed.
- **In a browser test** the server's clock is stopped at `testNow`, in `tests/browser/now.ts`. `startWithOwnClock()`, in `tests/browser/own-clock.ts`, starts another server whose clock the test moves. `signUp`, in `tests/browser/account.ts`, creates an account.
