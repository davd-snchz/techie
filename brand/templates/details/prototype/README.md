# PROTOTYPE, throwaway

Question: how does a person add, edit and read an Opportunity? ([Opportunity form and details prototype](https://github.com/davd-snchz/techie/issues/18))

`?variant=C`, the default, is the chosen one, on a wide screen and on a phone.

Three variants on one page, switchable with `?variant=` or the bar at the bottom, each with the same invented cases (`?data=`):

- **A, Page**: the details and the form are two separate pages. The form shows every field, with a preview beside it.
- **B, Live sheet**: a sheet beside the Timeline. There is no form: each piece is edited where it is read.
- **C, Calendar**: a layer in the centre. The dates are painted on a calendar, and the same calendar is how they are read.

Run `npm run details:prototype` in `brand/templates/` and open `out/details/prototype.html`. Nothing is stored.
