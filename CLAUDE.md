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

- Techie has its own brand, derived from [my-space-base](https://github.com/davd-snchz/my-space-base) (folder `brand/`) but with its own palette and aesthetic goal. David writes it.
- Until it exists, do not copy the my-space-base palette into Techie. Keep prototypes in greyscale.

## Domain

- Use the terms in `GLOSSARY.md`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `davd-snchz/techie`, through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
