# Before opening a version

What no automatic test can see. Go through it on the deployed site before opening a version to people, and before moving Techie to another computer. A smaller change only needs the parts that it touches.

- Copy the headings into the ticket of the version, and write the date and the result there. This document holds no results.
- What goes wrong becomes an issue of its own.
- Use an account made for this, and name each Opportunity and Post "TEST 1", "TEST 2"... so that they are easy to find. Delete the account at the end.

## Sign in with Google

Needs a Google account that Techie does not know.

1. In a private window, open Techie, press "Sign in" and then "Continue with Google".
2. Choose the account.
3. Give a Public Name, say that you are 14 or older, and create the account.
4. In Settings, sign out. Sign in with Google again.

**What must be seen:** Google names Techie and asks only for the email. Techie never shows the name or the photo of Google. The second time it enters at once, in the same account.

## Connect a real Claude

1. In Techie, open Settings, "Connect your AI", and follow the steps for Claude as they are written.
2. In a new chat, send a screenshot with a title and a closing date, and "Add it to Techie".
3. Send another one where a date has a month but no day.
4. Send the first one again.
5. Ask "What is next in Techie?", and then to mark TEST 1 as applied.
6. On the phone, with the same account of Claude, ask what is next.
7. In Settings, "Connected AIs", disconnect it. Ask Claude again.

**What must be seen:** the steps match the buttons that Claude has today. The page to accept says where the access is sent. The date is the one of the screenshot. Claude asks for the missing day and does not make it up. It says that the repeated one is already there. It says what it changed, with the value from before. The phone needs no other connection. Once disconnected, it can do nothing and asks to connect.

### Creating the account on the way

Needs an email that Techie does not know.

1. In a private window, sign in to Claude, and not to Techie.
2. Add Techie as a connector, with the address `/mcp` of the site.
3. When Techie opens, sign in with the new email, and choose a Public Name.
4. Accept the connection.

**What must be seen:** after creating the account comes the page to accept, with the new Public Name, and not the empty Timeline. After accepting, Claude says that it is connected and can add an Opportunity.

### ChatGPT, optional

It is best effort, and does not stop a version. Follow its steps in Settings, on the web, and repeat 2 to 5 of Claude. Until it works, the landing does not name it.

## Look at the Galaxy

With at least ten Opportunities of different Categories, one of them closing within a week and one with an Application Window and an Event. On a computer with a mouse, and on a phone.

1. Leave it alone for a minute, in Week, Month and Year.
2. Select the Star with an Event, and let it go.
3. With a mouse, pull a Star, let it go, and throw it against others. Turn and tilt the background.
4. On the phone, turn with one finger and zoom with two.
5. Add one that closes in a few minutes, with its time. Wait for it with the Galaxy open.
6. Ask the system for less motion, and open it again.
7. On a modest phone, [measure it](../README.md#measure-the-galaxy-on-a-phone).

**What must be seen:** it looks as [`brand/specs.md`](../brand/specs.md) says, and it is pleasant. The turn is slow and does not jump. The names can be read and do not cover each other. Only the closing date within a week is red. The thread follows the curve, and the pulled Star springs back. The one that passes falls once into the Black Hole. With less motion nothing turns or falls, and a line says what has passed. On the phone it never goes under 30 frames a second while touched.

## Use a screen reader

With one that people use: NVDA on Windows, VoiceOver on a Mac or an iPhone, TalkBack on Android or Orca on Linux. Without looking at the screen, and in each language at least once.

1. **The form.** Add an Opportunity with only a title and a closing date that has passed. Then save one with no title.
2. **The Galaxy.** Go through the list of Stars with the arrows, select one, read its panel and leave it. Open the Black Hole and close it.
3. **The Feed.** Find a Post by a word, read it, give an Upvote and take it back, and open "More".

**What must be heard:** each field with its name, and its warning or its problem without looking for it. On trying to save, the field that is missing. Each Star with its name, its count with the verb and its dates, in the order of who speaks first. That one is selected, and its panel next. How many Upvotes there are and whether yours is given. After closing a layer, you are where you were. Nothing is said twice, and nothing in the other language.

## The date field on a real phone

On an iPhone with Safari and on an Android phone with Chrome.

1. Add an Opportunity, and touch the field of a date. Choose a day with what the phone offers.
2. Pick another one on the calendar of Techie.
3. Add a time and a time zone. Then remove the time.
4. Clear a date, and leave another one half written. Save.

**What must be seen:** the field and the calendar always say the same day, in the order of the language of the phone. Nothing is under the keyboard and the page does not zoom by itself. What is half written is said next to its field, and nothing else is lost.

## Rehearse a restore

1. In the folder of production: `docker compose run --rm backup rehearse`.
2. Check that the password manager has the password of the copies and the value of `BACKUP_REPOSITORY`, and that you can enter Backblaze without that computer.

**What must be seen:** it says that the copy was restored and it worked. [`production/README.md`](../production/README.md#look-after-the-backups) has the rest.

## Approve the words

Read in both languages, on the site: the landing, the warnings of the form (a passed date, one more than a year and a half away, a window that closes after the Event starts, a repeated link and a repeated title) and any words that are new.

**What must be seen:** each one sounds natural in its language, says what [`brand/voice.md`](../brand/voice.md) says, and announces nothing that does not exist.

## The legal points

This is a list of what to look at, not legal advice. Whoever answers for the data decides, and asks a professional if in doubt. The law changes, so open each text again.

| Look at | Official text | What Techie does |
|---|---|---|
| The age to consent in Spain: 14 | [Ley Orgánica 3/2018](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673), article 7 | It asks for it when creating an account |
| What people are told about their data | [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj), articles 13 and 14, and Ley Orgánica 3/2018, articles 11 and 12 | The privacy page |
| Having a copy, and having it deleted | GDPR, articles 12, 15, 17 and 20 | Download and delete, in Settings. The contact address for the rest: answer within a month |
| Companies outside the European Union | GDPR, articles 28 and 44 to 46, and the contract of each company | The privacy page names them |
| Cookies without asking permission | [LSSI](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758), article 22.2, and the [guide of the AEPD](https://www.aepd.es/guias/guia-cookies.pdf) | Only those that Techie needs or that keep what was chosen |
| Legal notice with name, address and tax number | LSSI, article 10 and its annex: only for an economic activity | None, while there is no such activity |
| Showing what people publish | [DSA](https://eur-lex.europa.eu/eli/reg/2022/2065/oj), articles 3, 11, 12, 14, 16 and 17: for services normally provided for remuneration. Article 19 frees small companies of what follows it, not of these | Reports, and Notices with the reason |

1. Read the privacy page in both languages next to what has changed since the last time: a new company, a new cookie, or something else that is kept.
2. Read the articles of the table, and see whether they have been modified.
3. Write to the contact address of the privacy page from another email.

**What must be seen:** the page says all that Techie keeps, who receives it and for how long, and nothing that is not true. The message arrives. If Techie begins to earn money, with advertising, payments or donations, the last two rows change: look at them before. People are told before that too, and they can take their data with them or delete it.
