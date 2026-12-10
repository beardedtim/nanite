# Step 3: Markdown component (round 2)

## Files

- `pnpm-workspace.yaml`: catalog entries `react-markdown: 10.1.0` and `remark-gfm: 4.0.1`.
  react-markdown needs `react >=18` and `@types/react >=18`; the repo has 19.3.x.
- `packages/components/package.json`: both as `catalog:` dependencies. `pnpm-lock.yaml` was
  updated by `pnpm install`, with no peer warnings.
- `biome.jsonc`: a `noRestrictedImports` pattern for `react-markdown`, `remark-gfm` and their
  subpaths, in every override that bans `@tiptap/**`. The components override does not ban them.
- `.docs/ARCHITECTURE.md` Enforcement: a new bullet saying `react-markdown` and `remark-gfm` may be
  imported only in components (round 1).
- `packages/components/markdown/Markdown.tsx` (new): `<Markdown source streaming? />`.
- `packages/components/markdown/markdown.test.tsx` (new): 19 browser-mode tests.
- `packages/components/index.ts`: exports `Markdown` and `MarkdownProps`.

## What was built

react-markdown and remark-gfm render plain elements, styled by one Chakra `css` object. There are
four overrides:

- **Links:** a Chakra `Link`. Every link opens in a new tab with `rel="noopener noreferrer"`,
  except in-page `#…` links such as footnotes, which stay in the tab (round 2). Other
  attributes, such as `title` and the footnote ids and labels, pass through. A URL that was
  sanitised away renders as plain text.
- **Images:** shown as their alt text and never loaded.
- **Tables:** scroll sideways when too wide.
- **Header cells:** get `scope="col"`.

Raw HTML uses react-markdown's default: it is shown as literal text and never becomes elements.
react-markdown's default `urlTransform` neutralises unsafe URLs. The GFM footnotes heading is
visually hidden. `streaming` adds an `aria-hidden` cursor and changes nothing else.

## Review round 1

| Item                                        | Done                                                                                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 1. Images not loaded                        | `img` override shows the alt text. Test added; red twice. Reason recorded in the plan.                                       |
| 2. Raw HTML shown as text                   | `skipHtml` removed. The test checks literal text and that no element is created; red 5 ways.                                 |
| 3. Links: only external ones open a new tab | `#` and footnote links stay in the tab (relative links: see round 2). `title` is kept. Footnote id repeats noted for step 4. |
| 4. ARCHITECTURE.md Enforcement              | Bullet added.                                                                                                                |
| 5. Regression tests                         | `data:` link, `javascript:` and `data:` autolinks, `https` and `www.` autolinks, HTML `<a>`/`<iframe>`.                      |

## Review round 2

All links except `#…` now open in a new tab. Before, relative and `//host` links reloaded the app
in the same tab. Three tests were added (relative, bare relative, protocol-relative), and they go
red under the round-1 rule. The in-page test goes red if `#` links also get a target. The plan's
deviation text is updated.

## Claims and evidence

| Claim                                                                                     | Evidence                                   |
| ----------------------------------------------------------------------------------------- | ------------------------------------------ |
| `pnpm code-check` exits 0 with no warnings                                                | `code-check.log` (last line `exit=0`)      |
| components tests 14 -> 33, all pass                                                       | `code-check.log`                           |
| Every behaviour group's test goes red on a deliberate bug (18 bugs)                       | `red-tests.md`                             |
| Source restored after each red run                                                        | `red-tests.md` (Restoration)               |
| Only components may import react-markdown and remark-gfm                                  | `red-tests.md` (Biome restriction)         |
| Renders the sample correctly: HTML as text, image as alt, hidden footnote heading, cursor | `markdown-sample.png` (retaken in round 1) |

`markdown-sample.png` was taken by a temporary Vitest browser test (`page.screenshot`), which was
deleted afterwards.

These suites are not timing-sensitive, so there were no repeat runs.

## Deviations

These are recorded in `.scratch/chat/PLAN.md` under "Step 3 deviations": HTML is shown as text;
images are not loaded (because of data exfiltration); every link except `#…` opens a new tab;
footnotes are kept, and their repeated ids are noted for step 4; header cells get `scope="col"`;
the cursor sits on its own line after the last block.

## Unverified

- I didn't test with a screen reader. Accessibility is checked only through the accessibility tree
  that Vitest's locators compute (roles, names, `aria-hidden`).
- No network check: I did not observe network traffic to confirm that an image is never fetched.
  The claim rests on no `<img>` element existing, which the test asserts.
- The footnote reference link failed `toBeVisible()` in Vitest even though it shows in a
  screenshot, possibly because it sits inside a `<sup>`. The test asserts its role, name, `href`
  and missing `target` instead.
- The component in the real app: step 6 records it.
