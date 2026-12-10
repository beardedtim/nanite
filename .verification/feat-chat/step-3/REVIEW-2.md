# Step 3 review, round 2

VERDICT: CHANGES REQUESTED

`timeout 300 pnpm code-check`, run by the reviewer and unpiped, exited 0 with no warnings. Tests:
use-cases 119, components 30, adapters 65, widgets 17, features 40, apps/web 25, all pass.

Round 1's items are fixed: images, HTML as text, link `title` and attributes, ARCHITECTURE.md,
and the regression tests. One finding is new. It comes from the round-1 link change.

## should-fix

1. **`packages/components/markdown/Markdown.tsx:67,86`: relative, protocol-relative, `irc:` and
   `xmpp:` links navigate the app's own tab.** `externalUrl` matches only `http(s):` and
   `mailto:`. Every other surviving URL gets no `target`. A reviewer probe rendered each of these
   with no `target`:
   - `[p](//evil.test/x)` → `<a href="//evil.test/x">`
   - `[r](/assistant)` → `<a href="/assistant">`
   - `[w](notes)` → `<a href="notes">`
   - `[i](irc://irc.example.com/x)` → `<a href="irc://…">`
   - `[x](xmpp:a@b.c)` → `<a href="xmpp:…">`

   These are plain `<a>` elements, not router links, so clicking one is a full page load. Here is
   what happens:
   - An Assistant Reply says "see [your notes](/notes)". The User clicks it, the app reloads, and
     every in-memory Conversation is gone. That is exactly the loss the deviation gives as its
     reason for new tabs (Q8).
   - `//evil.test/x` leaves the app in the same tab, with no `noopener`/`noreferrer`.

   Fix: open everything except in-page `#…` links in a new tab. In other words, test
   `href.startsWith("#")` for "stay", not a list of external schemes. Then add a test with a
   relative link and a `//host` link. The deviation text ("relative … get no `target`") needs the
   same update.

## nit

2. **`Markdown.tsx:108`: an image with no alt text renders nothing at all.** For example,
   `![](https://evil.test/?q=secret)` becomes an empty `<p></p>`. That is safe, but the reader gets
   no sign that the text contained an image. A placeholder such as "[image]" would show it. This
   is a product choice; the decision is already recorded in the plan.
3. **Cursor placement with footnotes.** In the retaken screenshot, the streaming cursor sits after
   the footnote list, below "Still typing the last line". So while a Reply with footnotes streams,
   the cursor is not where the text is arriving. This follows from the recorded "sibling cursor"
   deviation; step 4 can revisit it.
4. **`markdown.test.tsx:216`: `querySelectorAll("form, b, iframe, script")` is a DOM-structure
   query.** TESTING.md steers away from these, but `<form>`, `<b>`, `<iframe>` and `<script>` have
   no role to query by, and the assertion is the security claim itself. Accepted. The red-test
   entry ("extra `<b>`/`<iframe>`") shows it can fail.

## Checked and fine

- **HTML and images (probe re-run in a scratch copy, each payload rendered and its `innerHTML`
  dumped).** For every payload, the container held no `img, iframe, video, audio, source, link,
object, embed, form, script, svg, style, input, picture, track, frame`. All tags appear as
  escaped literal text. The payloads were:
  - `<img onerror>`, both block and inline
  - `<iframe>`, both block and inline with `srcdoc`
  - `<script>`
  - inline and block `<form>`
  - `<video>`, `<audio>`, `<source>`, `<link>`, `<object>`, `<embed>`
  - `<svg onload>`
  - `<style>` with a `url()`
  - HTML `<a href="javascript:">`

  Markdown images become their alt text in a `<span>`. That covers inline, reference-style
  (`![a][r]`), and an image inside a link (`[![badge](…)](https://…)`, where the link keeps the
  alt text "badge"). `performance.getEntriesByType("resource")` listed no request to any probe
  URL, and the test global I set as a tripwire stayed undefined.

- **Unsafe URLs:** `[x](javascript:…)` and `[x](data:text/html,…)` render as `<span>x</span>`.
  The `javascript:` and `data:` autolinks are covered by the new tests.
- **Footnotes:**
  - The reference `<a>` keeps `id`, `data-footnote-ref` and `aria-describedby="footnote-label"`,
    and has no `target`.
  - The back-reference keeps `aria-label="Back to reference 1"`, also with no `target`.
  - The `Footnotes` `<h2 class="sr-only">` computes to `position: absolute`, 1×1 px,
    `clip: rect(0,0,0,0)`, `display: block`, `visibility: visible`, with no `aria-hidden`.
    `getByRole("heading", { name: "Footnotes" })` finds it, so it stays in the accessibility tree
    and the reference's `aria-describedby` still resolves.
  - Repeated ids across Messages are recorded for step 4.
- **`markdown-sample.png` (retaken)** renders sensibly:
  - `How do I use a <form> here?`, `<b>tags</b>` and `<img src=x onerror=…>` show as literal text.
  - The image shows as "a cat", and the bad link as plain text.
  - The footnote reference is superscript, and the footnote list has its ↩ back-link with the
    heading hidden.
  - The table, lists, quote and code look as they did in round 1.
- **Red-test spot-check (3 new entries, scratch copy, file `cmp`-identical after restore):**
  - Removing the `img` override → "shows an image as its alt text…" fails (`found <img`).
  - `externalUrl = /.*/u` → "keeps in-page links and footnotes in this tab" fails
    (`not.toHaveAttribute("target")` on `top`).
  - Dropping `{...rest}` → the external-links test (`title`) and the in-page/footnotes test fail.

  All three match `red-tests.md`.

- **`.docs/ARCHITECTURE.md`:** the Enforcement bullet was added. Biome, layering and catalog are
  unchanged since round 1, where I probed them.
- **Tests:** 16 tests, queried by role and name (the one DOM query is covered in nit 4), named for
  behaviour.
