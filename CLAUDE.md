# CLAUDE.md

Techie shows what a person has to do next, and how much time is left to do it.

## Language

- Everything stored in this repo is in English: code, comments, docs, issues, commit messages.
- The website ships in two languages, English and Spanish.
- Talk with David in Spanish.

## Commits

- One commit per small change. Do not batch unrelated changes.
- Follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `chore:`...
- Never add co-author or "generated with" lines, in commits or pull requests.

## Brand

- The brand lives in `brand/`: `vision.md`, `voice.md`, `specs.md`, `tokens.json` (W3C Design Tokens), `assets/` (marks) and `templates/` (images in code).
- It derives from [my-space-base](https://github.com/davd-snchz/my-space-base) (folder `brand/`) but has its own palette and aesthetic goal. Do not copy the my-space-base palette into Techie.
- `brand/tokens.json` is the only source of design values. Never hard-code a colour outside it.
- Red (`role.*.urgent`) means the closing date of a pending Opportunity, a week or less away, and nothing else. An opening or an Event is never red. Never use it for buttons, links or errors.
- The Timeline and the Feed are day by default; the Galaxy is night by default.
- `brand/assets/` is generated: run `npm run marks` in `brand/templates/`, do not edit the files by hand.

## App

- How to start it, the checks and where each thing goes: `README.md`. Run `npm run check` before handing work over.
- Next.js brings its own docs for the installed version, in `node_modules/next/dist/docs/`.

## Domain

- Use the terms in `GLOSSARY.md`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `davd-snchz/techie`, through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
