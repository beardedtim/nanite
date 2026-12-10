# Step 3 review, round 3

VERDICT: APPROVE

`timeout 300 pnpm code-check`, run unpiped by the reviewer, exited 0 with no warnings. Tests:
use-cases 119, components 33, adapters 65, widgets 17, features 40, apps/web 25. All passed.

My first code-check run this round failed in apps/web with `Port 23315 is already in use`. That
was my own red-run in the scratch copy holding the Vitest browser port at the same time, not the
change. I re-ran code-check alone and it was clean.

## REVIEW-2 should-fix: resolved

- `Markdown.tsx:82-84`: a link stays in the tab only if `href` starts with `#`. Every other link
  gets `target="_blank" rel="noopener noreferrer"`. I re-ran the link probe in a scratch copy,
  dumping each link's rendered HTML:
  - `/assistant`, `notes`, `?x=1`, `//evil.test/x`, `irc://…`, `xmpp:…`, `https://…` (with
    `title="T"` kept) and `mailto:` all render with `target="_blank"` and
    `rel="noopener noreferrer"`.
  - `#top` and both footnote links have no `target`, and keep `id`, `aria-describedby` and
    `aria-label`.
  - `javascript:` still renders as `<span>`.
  - HTML `<img>` and Markdown images still create no loading element.
- New `it.each` tests cover `/notes`, `notes` and `//example.com/notes`. Red check: I restored the
  round-1 rule (`!/^(?:https?|mailto):/iu.test(href)`) in the scratch copy. All three new tests
  failed and the other 16 passed. The file was `cmp`-identical to the repo's after restoring.
- The plan's deviation text was updated to match, giving its reason and the round-2 history.

## nit

1. **`Markdown.tsx:71`:** the JSDoc line "in-page links (`#…`, such as footnotes) stay in this tab.
   Other attributes (a title, a footnote's id" runs past 80 columns. Prettier leaves comments
   alone, so `check:fmt` doesn't catch it. Rewrap it for consistency.

The nits from round 2 still stand and don't block approval:

- An image with no alt text renders nothing.
- The cursor sits after the footnotes.
- The test uses one justified DOM query.

## Checked and fine

The rest is unchanged since round 2, where I checked it:

- HTML is shown as text.
- Images are not loaded.
- The footnote heading is visually hidden but accessible.
- Biome, layering, catalog and ARCHITECTURE.md.
