# Templates

The marks and images of Techie, drawn in code from `brand/tokens.json`.

```sh
cd brand/templates
npm install
npm run setup               # once: downloads Chromium
npm run check               # contrast of every colour pair the brand uses
npm run marks               # writes brand/assets/*.svg
npm run render              # writes every piece to out/ (git-ignored)
npm run render -- og post   # only some pieces
npm run render -- --scale 2 # double-size copies
```

To use a Chromium you already have: `CHROMIUM_PATH=/path/to/chrome npm run render`.

- Words are in `copy.json`. A post turns red when `days` is seven or less.
- The Opportunities in the drawings are invented and live in `sample.json`, counted from the date in `today`.
- After changing a colour, run `check`, `marks` and `render`, in that order.
