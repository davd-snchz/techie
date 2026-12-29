# PROTOTYPE, throwaway

Question: how does the Galaxy work for people who cannot see it, cannot use a pointer or prefer less motion, and on weak phones? ([Accessibility and performance of the Galaxy](https://github.com/davd-snchz/techie/issues/21))

It starts from variant C of the [Galaxy prototype](https://github.com/davd-snchz/techie/issues/11). The bar at the bottom changes the data, passes a day, and switches between the app and a stand-in for the landing, and between normal and reduced motion. It also writes the frames per second, the worst frame, and what quality has been dropped.

`?level=0` to `?level=4` fixes the quality.

Run `npm run galaxy:prototype` in `brand/templates/` and open `out/galaxy/prototype.html`. `measure.mjs` and `zoom.mjs` time it with a slowed down CPU, and `look.mjs` takes pictures; all need Chromium.
