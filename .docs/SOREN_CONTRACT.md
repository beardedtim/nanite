# What nanite needs from Soren

**Soren** is the separate theology service, in its own repo, that holds the corpus and its search.
nanite's **Search** reads it over HTTP, and only from the API (`services/api`), at `SOREN_URL`
([ADR 0010](adr/0010-search-reaches-soren-through-the-api.md)). This page lists every Soren route,
field and status nanite uses, and what nanite does with each answer. Before you change one of them
in Soren, check here what it would break. Soren's own statement of the contract is the docstring of
its `src/soren/api/sources.py`; this page was written against Soren `7c9b02e`. What the Assistant
service reads from Soren's MCP server is a separate page,
[`SOREN_MCP_CONTRACT.md`](SOREN_MCP_CONTRACT.md).

The code that holds nanite to this page is `services/api/src/search/`: `sorenWire.ts` is the schema
of what nanite reads, `collections.ts` keeps Soren's sources as Collections, `mapping.ts` turns a
search into Soren's request and Soren's answers into nanite's wire, and `routes.ts` decides what
each status means. The tests fake Soren in the shape described here (`services/api/test/soren.ts`
and its `sorenAnswers.ts` and `sorenChecks.ts`; the client adapters' contract tests have a smaller
one in `packages/adapters/http/test/`), so a change on Soren's side shows up only in a manual run
against the real Soren.

## The rules

- **Soren may change what it returns, not how.** nanite drops every key it does not read, so a
  field Soren adds never breaks it. A field nanite reads that is missing or of the wrong type fails
  the whole answer, and the User sees Search's error. The one exception is `GET /api/sources`,
  where a source or a filter nanite cannot read (such as a filter of a kind it does not know) is
  left out on its own.
- **Soren's words, as they are.** Source names and descriptions, filter names and descriptions,
  and value names go to the browser unchanged (a translation's full name, "New International
  Version", included). Optional fields Soren leaves out stay out; nanite never sends `null` for
  them.
- **A source is a Collection.** Every source `GET /api/sources` lists becomes a Collection of
  nanite's, with Soren's key as its ID. Soren's word for it is _source_; its own `collection` is a
  Sefaria collection, which is just a Filter to nanite.
- **IDs are UUIDs.** A Passage's ID is Soren's UUID for the passage (version 5, lowercase,
  `ff51d0b4-42a3-5686-b955-ea77a043e2a3`), passed to the browser as it comes, with its source's
  key as the Collection. Soren computes it from the passage's source, document, place and text, so
  it survives a re-index and a fresh database while those are unchanged. When the text or place
  changes, the passage gets a new UUID and the old one answers 404, never another passage. nanite
  stores no ID, so a changed one costs at most one "This passage is no longer available." in an
  open panel.
- **No sign-in.** Soren checks nobody. The API checks the User's sign-in before it calls Soren, and
  sends Soren nothing about the User.
- **Time limit.** Each call to Soren has 10 seconds to answer, status and body together. When the
  time runs out, the API cancels the request to Soren. A search or passage request also cancels its
  call when the browser goes away.

## `GET /api/sources`

The API reads it to build the Manifest's Collections and to check each search against them.

**The cache.** The API keeps the list in memory, per process. A list is served for 5 minutes, then
read again on the next request that needs it. Requests at the same moment share one read. A failed
read (unreachable, a non-200, a body nanite cannot read, or 10 seconds without an answer) keeps the
last good list and is logged as `Search Collections are unavailable`; Soren is asked again 30
seconds later at the soonest, so a Soren that comes up after the API is found quickly. Until the
first good read there is no list:

- `GET /v0/manifest` lists no Collections, and the web app shows Search as unavailable. The
  Manifest never fails for Soren, and waits for a read at most 2 seconds (or the time limit, if
  shorter); past that it answers with what it has, and the read finishes for the next request.
- `POST /v0/search` and the passage route answer 502 `Search is unavailable.`

### What nanite reads

```text
{ sources: [{ key, name, description, filters: [Filter] }] }
```

| Field         | Type   | What nanite does with it                                      |
| ------------- | ------ | ------------------------------------------------------------- |
| `key`         | string | The Collection's `id`; a repeated key keeps its first source. |
| `name`        | string | The Collection's `label`.                                     |
| `description` | string | The Collection's `description`.                               |
| `filters`     | list   | The Collection's Filters, in order.                           |

A **Filter** is `{ key, name, kind, description? }` plus, by kind:

| `kind`   | Fields nanite reads                                      | nanite's Filter                                                                                                                                           |
| -------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `choice` | `options` (`fixed` or `per-search`); `values` when fixed | `{ kind: "choice", key, label: name, description? }`, and for a fixed choice `options`: each value as `{ value: key, label: name, count: null, parent? }` |
| `range`  | `min?`, `max?`, `step?` (numbers)                        | `{ kind: "range", key, label: name, description?, min?, max?, step? }`                                                                                    |
| `text`   | `placeholder?`                                           | `{ kind: "text", key, label: name, description?, placeholder? }`                                                                                          |

A value's `parent` is a tradition family's tradition (`anglican` under `protestant`). A filter of
another kind, or one missing a field above, is left out; a repeated filter key keeps its first.
Soren declares only `choice` filters today (`author` and `translation` per search; `era`,
`tradition` and `collection` fixed); a `year` range is planned.

## `POST /api/search`

The API calls it for each page of `POST /v0/search`, after checking the search against the cached
Collections.

### What nanite sends

```json
{
  "q": "grace",
  "sources": [
    { "source": "ccel", "filters": { "author": "augustine" } },
    { "source": "bible", "filters": {} }
  ],
  "limit": 10,
  "cursor": "eyJ2IjoxLCJvIjoxMH0"
}
```

| Field     | Value                                                                                                                                                                                 |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `q`       | The User's words, trimmed. Never blank: the API answers 400 itself for a blank query.                                                                                                 |
| `sources` | Each chosen Collection, in the browser's order, each once, as `{ source: <Collection ID>, filters }`. Soren ranks them as one query.                                                  |
| `filters` | Each Filter set, by its key: a choice's or text's value as a string (trimmed, never blank), a range as `{ from?, to? }` with the end not set left out. Only keys the source declares. |
| `limit`   | Always `10`.                                                                                                                                                                          |
| `cursor`  | The browser's cursor, as it came (Soren's `next_cursor` from the page before); left out for the first page.                                                                           |

nanite leaves `mode`, `notes` and `facets` at Soren's defaults (any word, footnotes included,
facets on). A choice value Soren does not know (a stale era) is not an error: that source matches
nothing.

### What nanite reads

```text
{ total, next_cursor, hits: [Hit], facets: { [source]: { [filterKey]: [Facet] } } }
```

| Field         | Type              | What nanite does with it                                                 |
| ------------- | ----------------- | ------------------------------------------------------------------------ |
| `total`       | integer ≥ 0       | The page's `total`: every match under the query and all the Filters.     |
| `next_cursor` | string or null    | The page's `next`, as it comes; `null` on the last page.                 |
| `hits`        | list of Hit       | The page's Passages, in Soren's order.                                   |
| `facets`      | object (not null) | The page's `options`, by Collection ID and Filter key, in Soren's order. |

A **Facet** is `{ key, name, count, parent? }`; nanite makes it the option
`{ value: key, label: name, count, parent? }`. Soren lists every choice filter of each requested
source (possibly empty), each counted with that source's other filters applied.

A **Hit** is a passage's place (below) plus:

| Field     | Type   | What nanite does with it                                                                  |
| --------- | ------ | ----------------------------------------------------------------------------------------- |
| `source`  | string | The Passage's Collection: the request's key (`bible`, not the stored `biblegateway`).     |
| `snippet` | string | The Passage's summary: its `<b>` and `</b>` tags removed, then its HTML entities decoded. |

The snippet is HTML: the matched words in `<b>…</b>` and the rest escaped. nanite decodes `&amp;`,
`&lt;`, `&gt;`, `&quot;`, `&apos;`, `&nbsp;` and numeric references (`&#39;`, `&#x27;`), in one
pass, so `&amp;lt;` becomes `&lt;`, not `<`. An unknown named reference is left as it is.

### A passage's place

These fields come on each hit and on a full passage. nanite reads only these:

| Field              | Type            | What nanite does with it                                                                            |
| ------------------ | --------------- | --------------------------------------------------------------------------------------------------- |
| `id`               | UUID string     | The Passage's ID, as it comes.                                                                      |
| `kind`             | string          | `note` adds ` (footnote)` to the title.                                                             |
| `title`            | string          | The detail **Work**; also the title when there is nothing better.                                   |
| `label`            | string          | The Passage's title, when not empty.                                                                |
| `section_path`     | list of strings | Else its last non-empty entry is the title.                                                         |
| `by`               | string          | The detail **By** (a name, `anonymous`, `mixed authorship`, or a Bible's translation).              |
| `era_label`        | string or null  | The detail **Era**; `null` when Soren does not know it (Bible verses).                              |
| `tradition_labels` | list of strings | The detail **Tradition**, joined with `, ` (`Protestant (Lutheran), Catholic`); empty when unknown. |
| `where`            | string          | A full Passage's source line (`Confessions › Book I › Chapter 1`, `John 3:16 (CEB)`).               |

A Passage's `details` are By, Work, Era and Tradition, in that order, each left out when empty.
Soren sends more (`score`, `credit`, `author_id`, `era`, `traditions`, `editorial` and others);
nanite ignores it.

### Statuses

| Soren answers                                                                                                     | nanite's `POST /v0/search` answers                                         |
| ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 200 with a body in the shape above                                                                                | 200 with the page                                                          |
| 422 `empty_query`                                                                                                 | 400 `{"error":"Type something to search for."}`                            |
| 422 `unknown_source`                                                                                              | 400 `{"error":"This search names a Collection there is none of."}`         |
| 422 `unknown_filter`                                                                                              | 400 `{"error":"This search sets a Filter its Collection does not offer."}` |
| 422 `invalid_value`                                                                                               | 400 `{"error":"This is not a valid search."}`                              |
| 422 `invalid_cursor`                                                                                              | 400 `{"error":"This search's cursor is not one the API made."}`            |
| 422 with any other code, or a body that is not `{"error":{code}}`                                                 | 502 `{"error":"Search is unavailable."}`                                   |
| 200 with a body that fails the shape                                                                              | 502 `{"error":"Search is unavailable."}`                                   |
| Any other status: 503 (`index_missing`, or FastAPI's `{"detail"}` when its database is down), 500, 404, other 2xx | 502 `{"error":"Search is unavailable."}`                                   |
| No answer: unreachable, or nothing within 10 seconds                                                              | 502 `{"error":"Search is unavailable."}`                                   |

The API answers most of these 400s itself, before it calls Soren: a body it cannot read or a blank
query, a Collection the cached list does not have or one named twice, a Filter key its Collection
does not declare, a value of another kind than its Filter's, and a cursor that is not URL-safe
base64 of at most 512 characters. Soren's 422s cover what the cache cannot know (a list older than
Soren's) and cursors Soren did not make. Each 502 is logged by the API with the message
`Search is unavailable` and its cause, unless the browser went away first.

## `GET /api/passages/{id}`

The API calls it for `GET /v0/collections/:collectionId/passages/:id`, but only when the ID is a
UUID (hyphenated, in either case; Soren reads both) and the Collection is in the cached list. Any
other ID or Collection answers `{"passage": null}` without calling this route, so nothing but hex
digits and hyphens ever reaches Soren's path. Soren answers 422 to anything not a UUID. Soren's
passage route is not scoped by source; nanite answers the Passage with the Collection it was asked
for.

### What nanite reads

A passage's place (above), plus:

| Field  | Type   | What nanite does with it                                                                                                            |
| ------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `text` | string | The Passage's full text, as Soren sends it (plain text, not escaped; shown as Markdown). Its first 200 code points are the summary. |

nanite does not read `source` here, nor `notes`, `previous_id`, `next_id` (UUIDs, like `id`) or
`seq`.

### Statuses

| Soren answers                                        | nanite's passage route answers           |
| ---------------------------------------------------- | ---------------------------------------- |
| 200 with a body in the shape above                   | 200 `{"passage": {…}}`                   |
| 404 (no such passage)                                | 200 `{"passage": null}`                  |
| 200 with a body that fails the shape                 | 502 `{"error":"Search is unavailable."}` |
| Any other status, including other 2xx, 422 and 503   | 502 `{"error":"Search is unavailable."}` |
| No answer: unreachable, or nothing within 10 seconds | 502 `{"error":"Search is unavailable."}` |

## Not used

- `GET /api/search`, Soren's older search of one source (or `all`) with one set of filters and
  offset paging. nanite used it before Collections; `POST /api/search` replaces it.
- `GET /api/search/options` (every era and tradition). Fixed choices now come from
  `GET /api/sources`, so Soren may remove it as far as nanite is concerned.
- A passage's footnotes (`notes`) and its neighbours (`previous_id`, `next_id`).
- The `mode` and `notes` search fields, and `facets: false`.
