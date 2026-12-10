# Step 3: tests seen red (after review rounds 1 and 2)

Each bug was applied to `packages/components/markdown/Markdown.tsx` by a script (`red2.py` in the
session scratchpad). The script backed the file up, ran `pnpm vitest run markdown -t <pattern>` in
`packages/components`, and restored the backup after each run. Full output is in
`red-runs-round-1.log`; the round-0 output is in `red-runs.log`. Both are gitignored and kept
locally only. All runs below are against the round-1 code and tests.

| Behaviour                                             | Deliberate bug                                          | Test(s) that went red                                                  | Failure excerpt                                                                                |
| ----------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Headings, lists, code, emphasis                       | Render `source` as one plain `<p>`                      | headings; lists; inline and fenced code; emphasis (4)                  | `Cannot find element with locator: page.getByRole('heading', { name: 'Groceries', level: 1 })` |
| GFM (table, strikethrough, `www.` autolinks)          | `remarkPlugins` emptied                                 | tables and strikethrough; autolinks (2)                                | `Cannot find … getByRole('table').getByRole('columnheader', …)`; `www.example.org` link absent |
| Column headers                                        | `scope="col"` removed                                   | tables and strikethrough                                               | `Cannot find … columnheader { name: 'Item' }`                                                  |
| External links open in a new tab                      | `externalUrl` matches nothing                           | links that leave the app; autolinks (2)                                | `toHaveAttribute("target", "_blank")`                                                          |
| In-page links and footnotes stay in the tab (round 1) | `externalUrl` matches everything                        | keeps in-page links and footnotes in this tab                          | `not.toHaveAttribute("target")` on link `top`                                                  |
| Link title and footnote labels pass through           | Drop `{...rest}` on the link                            | links that leave the app (title); in-page/footnotes (aria-label)       | `toHaveAttribute("title", "Docs home")`; `Back to reference 1` link not found                  |
| Unsafe URLs neutralised                               | `urlTransform={(url) => url}`                           | javascript: link; data: link; javascript: autolink; data: autolink (4) | `expected document not to contain element, found <a`                                           |
| Images not loaded                                     | Remove the `img` override                               | shows an image as its alt text, without loading it                     | `expected document not to contain element, found <img`                                         |
| Images not loaded                                     | `img` override renders `<img alt src>`                  | same                                                                   | `found <img`                                                                                   |
| HTML shown as its text                                | `skipHtml={true}`                                       | shows HTML in the source as the text it is                             | `Cannot find element with locator: page.getByText('How do I use a <form> here?')`              |
| HTML shown as its text                                | Render `source` via `dangerouslySetInnerHTML`           | same                                                                   | `Cannot find … getByText('How do I use a <form> here?')`                                       |
| No elements from HTML: `<b>`, `<iframe>`              | Render an extra `<b>` and `<iframe>` after the Markdown | same                                                                   | `querySelectorAll("form, b, iframe, script")` `toHaveLength(0)` fails                          |
| No elements from HTML: `<strong>`                     | Render an extra `<strong>` after the Markdown           | same                                                                   | `found <strong>`                                                                               |
| No elements from HTML: `<a>`                          | Render an extra `<a href>` after the Markdown           | same                                                                   | `found <a`                                                                                     |
| Cursor hidden from AT                                 | `aria-hidden` removed                                   | shows a cursor, hidden from assistive tech, while streaming            | `toHaveAttribute("aria-hidden", "true")`                                                       |
| Cursor only while streaming                           | `{streaming \|\| !streaming ? (`                        | shows no cursor once the source is complete                            | `found <span`                                                                                  |

Notes:

- I moved the image test's `img` role check ahead of its text check. Before the move, the
  "`<img alt src>`" bug failed on the text check, not on the `img` check. Re-run after the move:
  both image bugs fail with `found <img`.
- `<form>` and `<script>` have no role to query. The test checks for them with
  `querySelectorAll` on the rendered container. That is the only DOM query in the file, and it
  checks the security claim itself. The extra-`<b>`/`<iframe>` bug proves the check can fail.

## Biome restriction (round 0, unchanged since)

I added temporary files importing `react-markdown` and `remark-gfm` to `packages/widgets/`,
`packages/features/`, `apps/web/src/`, `packages/adapters/`, and to `packages/components/` as a
control. `pnpm check:lint` exited 1 with 8 `noRestrictedImports` errors ("The Markdown renderer
stays inside @nanite/components."): two for each non-components file, and none for the components
file. I then deleted the files. The output is in `lint-red.log`. The reviewer repeated this probe
independently and got the same 8 errors (`REVIEW-1.md`).

Round 2 replaced `externalUrl` with `href.startsWith("#")`. The two round-2 rows above were run
against the round-2 code. The round-1 link rows describe the `externalUrl` code, which no longer
exists, so the two round-2 rows replace them.

## Restoration

After every batch the script compared the file with its backup and printed `restored identical to
backup: True` (5 batches). The temporary screenshot test was deleted afterwards. `git status`
shows only the intended files.
