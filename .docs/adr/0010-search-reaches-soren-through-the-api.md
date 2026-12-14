# Search reaches Soren through the API

**Search** used to look through a small corpus held in the browser. It now searches **Soren**, the separate theology service that holds the corpus and its search. Soren lives in its own repo, is written in Python, and is not a nanite service: nanite does not build, start or own it. The browser reaches Soren only through the API, and the API finds Soren at `SOREN_URL`.

- **Two signed-in routes translate.** `GET /v0/search` asks Soren's `GET /api/search` for one page of 10, with its facets, and `GET /v0/passages/:id` asks Soren's `GET /api/passages/{id}` for one Passage. Each turns Soren's answer into nanite's wire: Passages, a total, the next page's cursor, and Filter options with labels and counts. [`SOREN_CONTRACT.md`](../SOREN_CONTRACT.md) lists every Soren field nanite reads. In the browser, `createHttpSearchApi` implements the `SearchApi` port over these routes and checks each answer with its own schema: a 400 becomes a `rejected` error, and any other failure `unavailable` (ADR 0004).
- **Every Soren failure ends in nanite's own errors.** A search Soren refuses (its 422) answers 400 `This is not a valid search.` Soren unreachable, any other status, a body nanite cannot read, or no answer within 10 seconds answers 502 `Search is unavailable.`, and the API logs the cause. The browser shows Search's usual "Could not search right now." with Try again, or the passage panel's error. There is no fallback to the in-browser corpus.
- **`SOREN_URL` keeps its path.** The default is `http://127.0.0.1:9900`, where Soren's `task api` listens. Unlike `ASSISTANT_URL`, the API appends Soren's paths to the URL's own path, so a deployed Soren can sit under a prefix (`https://example.org/soren`). Moving to a deployed Soren changes only this env var.
- **nanite reads Soren as it is.** It uses Soren's IDs, total, `next_offset` and facets, with no fallbacks for features Soren used to lack. Soren may add fields; nanite drops the ones it does not read.

## Considered Options

- **The browser calls Soren directly, at a `VITE_*` URL.** We rejected it: it breaks the rule that the API is the one service the browser calls ([`ARCHITECTURE.md`](../ARCHITECTURE.md)). Soren would need CORS and would have to be public, so anyone could search it without signing in. And moving Soren would need a rebuild of the web app.
- **Fallbacks for features Soren lacked** (stand-in IDs, excerpts, facets derived from one page, an extra hit to tell whether there is a next page). We wrote them in early plans and dropped them once Soren shipped IDs, totals, paging, facets and a passage route.
- **Running Soren in nanite's compose or `task dev`.** We left it out: Soren has no container image yet, and it is started from its own repo.

## Consequences

- Search needs Soren running, migrated and indexed. `task dev` does not start it. Without it, every search shows "Could not search right now."; the rest of the app works.
- Soren has no sign-in. Only signed-in Users reach it through the API, but anyone who can reach Soren's port can search it directly. A deployed Soren should bind privately, where only the API can reach it.
- Soren's passage IDs are row IDs that `soren index` rebuilds. A Passage open while Soren re-indexes may then read "This passage is no longer available." nanite stores no ID, so this is accepted; a stable ID is Soren's to add.
- The tests fake Soren at the API's `soren` dependency, since Soren cannot run in-process. Only a manual run against the real Soren checks that its answers still fit [`SOREN_CONTRACT.md`](../SOREN_CONTRACT.md).
- nanite now calls an author's branch of faith a **Tradition**, Soren's word, and a Passage carries a list of them. Search gains a **Type** Filter (Writings or Bible). Passages from Soren's other sources (Sefaria, the pseudepigrapha) have no Type yet, and show only when no Type is chosen.
- The Assistant does not reach Soren yet. Reaching it over MCP is later work.
