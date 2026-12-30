# Templates

The marks and images of Techie, drawn in code from `brand/tokens.json`.

```sh
cd brand/templates
npm install
npm run setup               # once: downloads Chromium
npm run check               # contrast of every colour pair the brand uses
npm run marks               # writes brand/assets/*.svg
npm run previews            # writes brand/assets/og-*.png, the previews of shared links
npm run render              # writes every piece to out/ (git-ignored)
npm run render -- og post   # only some pieces
npm run render -- --scale 2 # double-size copies
npm run ui                  # every element and view: out/ui/index-en.html and images
npm run ui -- --lang es --page   # only the page, in Spanish
npm run timeline            # the Timeline in motion, to play with: out/timeline/index-en.html
npm run galaxy              # the Galaxy in motion, to play with: out/galaxy/index-en.html
```

To use a Chromium you already have: `CHROMIUM_PATH=/path/to/chrome npm run render`.

- Words are in `copy.json`. A post turns red when `days` is seven or less.
- The Opportunities in the drawings are invented and live in `sample.json`, counted from the date in `today`.
- `lib/spikes.mjs` draws the Timeline of the product. `timeline/` puts it in motion: `line.js` points, selects and bends the spikes.
- `galaxy/` holds the Galaxy in motion: `sky.js` turns it, pulls its Stars and makes them collide.
- `ui/` holds the interface: `ui.css` (look), `icons.mjs`, `kit.mjs` (elements), `views.mjs` (views), `crowd.mjs` (many invented Opportunities, to see a full view). It is a design
  reference; the product reads the same tokens. `npm run ui` fails if anything is wider than its screen.
- After changing a colour, run `check`, `marks`, `previews` and `render`, in that order.
