# PROTOTYPE, throwaway

Question: how should the Feed look and behave, wide and on a phone? ([Feed prototype](https://github.com/davd-snchz/techie/issues/19))

`#variant=E`, the default, is the chosen mix: A on a wide screen and B on a phone.

Three variants on one page, switchable with the bar at the bottom or the left and right arrows:

- **A, List**: the brand's drawing. One column, each Post with its shape, its facts and its button.
- **B, Index**: thin rows, and only one Post speaks: in a panel beside them, or in place on a phone.
- **C, Posters**: a grid where the time left is the largest thing in each Post.

The bar also changes the data, the session, the width and whether the Feed uses red. Everything lives in memory.
The form is only a placeholder: it belongs to the ticket of the Opportunity form.

Run `npm run feed:prototype` in `brand/templates/` and open `out/feed/prototype.html`.
