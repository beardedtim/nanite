# Hand-off: account-feature

## For `web-wiring`

- Import `Account`, `AccountContext` and the type `AccountContract` (and `AccountStatus`, if you want
  the status union) from `@nanite/features`. `AccountContract` is
  `{ status, userName, error, signIn(), signOut() }`; map `SessionState` onto it in `Shell`:
  `userName` from `state.user?.name`, `error` from `state.error`.
- `Account` renders `null` while `checking` or `completing`, and a `size="sm"` button (32px tall)
  otherwise. A plain flex row (`justify="space-between"`, `align="center"`) does **not** keep its
  height across that change: in this folder's screenshots the bordered row is 49px tall with nothing
  (`01`, `04`) and 61px with a button (`02`, `03`, `05`, `06`). Reserve the height so the header
  does not jump when the session check finishes, for example a `minH` on the header row at least the
  `sm` button's height plus the row's vertical padding, or vertical padding on `Navigation` only
  (with `py="3"`, `Navigation` alone is already 48px, taller than the button). Check it with
  screenshots in `checking` and `signedOut`.
- Every other status renders a `role="group"` named "Account". App tests can scope to it with
  `getByRole("group", { name: "Account" })`, then find "Sign in", "Signing in…" (disabled),
  "Sign out", the User's name as text, and the `role="alert"` with the error.
- `Navigation` draws its own bottom border and padding. If the header wraps both, move the border
  to the header row, or `Account` sits beside a bar whose border stops short of it. That layout is
  `web-wiring`'s call; `Account` has no border or padding of its own.
- `AccountContract` promises `error` is set and not empty whenever `status` is `failed`, and
  `userName` whenever it is `signedIn`. Keep that promise: pass the fixed domain message, never
  library text. If either is missing anyway, `Account` falls back to "Signing in didn't work. Try
  again." and "Signed in".
