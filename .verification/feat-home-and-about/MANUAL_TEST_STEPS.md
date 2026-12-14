# Manual test steps: Home and About get real content

## Setup

From the repo root, with Docker running:

```sh
task setup          # once: dependencies and the test browser
task dev            # Postgres, Keycloak, the API (:8787), the Assistant (:8788), the web app (:5173)
```

The scripted checks below need the evidence extracted first:

```sh
tar -xJf .verification/feat-home-and-about/evidence.tar.xz -C .verification/feat-home-and-about
```

## Steps

1. Open `http://localhost:5173/` signed out, in a window 1280 px wide.
   **Expect:** the headline "Read the early Church in its own words", the lead sentence, a dark
   button **Sign in to start reading** with a hard offset shadow, and on the right a small label
   "FROM THE LIBRARY" over a quoted passage, its author and work, and a smaller source line.
   (evidence: `home-1280-light.png`, `home-1280-dark.png`)
2. Reload the page a few times.
   **Expect:** the featured passage changes between loads (one of eight: Tertullian, Athanasius,
   Ephrem, Basil, Clement of Rome, Augustine, Irenaeus, Jerome).
3. Click **About** in the header, then **Home**.
   **Expect:** the same passage as before you left.
4. Scroll down Home.
   **Expect:** three sections, **Search the Fathers**, **Ask the Assistant** and **Keep notes**,
   each with a paragraph and a grey static picture; then "Where the texts come from, and who makes
   nanite: **About nanite**". Clicking in the pictures does nothing.
5. Click **Sign in to start reading** in the page (not the header), and sign in as `alice` /
   `alice` (the dev realm's test user).
   **Expect:** you land on `/search`.
6. Open `http://localhost:5173/` again, signed in.
   **Expect:** the button now reads **Search the Fathers** and has the hard shadow; clicking it
   opens Search. (evidence: `home-1280-light-signed-in.png`)
7. Narrow the window to 390 px (or use device emulation), on `/`.
   **Expect:** headline, lead, button, then the passage below them; sections stacked with their
   pictures below the paragraph. (evidence: `home-390-light.png`, `home-390-dark.png`)
8. Open `http://localhost:5173/about` at 390 px and 1280 px, light and dark (the header's sun/moon
   button switches).
   **Expect:** one reading column: **About**, a lead, then **The library** (with a list of three
   eras), **The Assistant**, **Your notes**, **Who makes it**. **Christian Classics Ethereal
   Library** and **ProductWard** are underlined links that open in a new tab.
   (evidence: `about-390-light.png`, `about-390-dark.png`, `about-1280-light.png`,
   `about-1280-dark.png`)
9. Run `OUT_DIR=$(mktemp -d) node .verification/feat-home-and-about/browser-check.mjs` while
   `task dev` runs.
   **Expect:** 12 `PASS` lines and `ALL PASS`: every sentence of the plan's copy is on both pages,
   the passage sits beside the opening at 1280 and below it at 390 in both schemes, and the call to
   action is the only element on Home with the hard shadow, signed out and signed in. Its
   screenshots go to the temporary folder, so the committed ones stay untouched. (evidence: `browser-check.log` in the archive)
10. Run `.verification/feat-home-and-about/red-tests.sh` (no dev server needed).
    **Expect:** 14 sections, each `Result: RED` and `restore: identical`; exit 0.
    (evidence: `red-tests.md` in the archive)
11. Run `pnpm fmt && pnpm code-check`.
    **Expect:** exit 0, no warnings; tests lib 6, components 37, use-cases 390, adapters 258,
    widgets 75, features 97, apps/web 119. (evidence: `check.log` in the archive)

## Not covered

- Screen readers were not run; the previews' `aria-hidden` and the focus order are covered by an
  app test (Tab from the button goes straight to **About nanite**).
- Browsers other than Chromium.
- Widths between 390 and 1280 other than by resizing by eye (the layout switches at Chakra's `md`
  and `lg` breakpoints).
