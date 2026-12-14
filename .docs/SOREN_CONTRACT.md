# What nanite needs from Soren

**Soren** is the separate theology service, in its own repo, that holds the corpus and its search.
nanite's **Search** reads it over HTTP, and only from the API (`services/api`), at `SOREN_URL`
([ADR 0010](adr/0010-search-reaches-soren-through-the-api.md)). This page lists every Soren route,
parameter and field nanite uses, and what nanite does with each answer. Before you change one of
them in Soren, check here what it would break.

The code that holds nanite to this page is `services/api/src/search/`: `sorenWire.ts` is the schema
of what nanite reads, `mapping.ts` turns it into nanite's wire, and `routes.ts` decides what each
status means. The tests fake Soren in the shape described here (`services/api/test/`), so a change
on Soren's side shows up only in a manual run against the real Soren.

## The rules

- **Soren may change what it returns, not how.** nanite drops every key it does not read, so a
  field Soren adds never breaks it. A field nanite reads that is missing or of the wrong type fails
  the whole answer, and the User sees Search's error.
- **IDs are UUIDs.** A Passage's ID is Soren's UUID for the passage (version 5, lowercase,
  `ff51d0b4-42a3-5686-b955-ea77a043e2a3`), passed to the browser as it comes. Soren computes it from
  the passage's source, document, place and text, so it survives a re-index and a fresh database
  while those are unchanged. When the text or place changes, the passage gets a new UUID and the old
  one answers 404, never another passage. Editing one CCEL paragraph can re-split the later passages
  of its section, and a change to how Soren reads a source can reissue every ID it touches. nanite
  stores no ID, so a changed one costs at most one "This passage is no longer available." in an
  open panel. Soren gave out integer row IDs before its stable IDs (Soren `7c9b02e`); this nanite
  needs a Soren at that commit or later.
- **No sign-in.** Soren checks nobody. The API checks the User's sign-in before it calls Soren, and
  sends Soren nothing about the User.
- **Time limit.** Each call to Soren has 10 seconds to answer, status and body together. When the
  time runs out, the API cancels the request to Soren and answers 502.

## `GET /api/search`

The API calls it for each page of `GET /v0/search`.

### What nanite sends

| Parameter   | Value                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| `q`         | The User's words, trimmed. Never blank: the API answers 400 itself for a blank query.                    |
| `source`    | `ccel` for the Type Filter `writings`, `bible` for `bible`, `all` when no Type is set.                   |
| `limit`     | Always `10`.                                                                                             |
| `offset`    | The cursor from the browser (1 to 6 digits), or `0` for the first page.                                  |
| `author`    | The Author Filter's value, a Soren author ID, only when set.                                             |
| `era`       | The Era Filter's value, a Soren era key, only when set.                                                  |
| `tradition` | The Tradition Filter's value, a Soren tradition or family key (`protestant`, `anglican`), only when set. |

nanite leaves `notes`, `mode` and `facets` at Soren's defaults (footnotes included, any word, facets
on), and never sends `work` or `translation`.

`source=all` covers everything Soren holds. Since Soren `f9a1632` that includes Sefaria and the
pseudepigrapha as well as CCEL and the Bible. The Type Filter still offers only Writings (`ccel`)
and Bible (`bible`), so those two sources are found only with no Type set.

### What nanite reads

```text
{ total, next_offset, hits: [Hit], facets: { authors: [Facet], eras: [Facet], traditions: [Tradition] } }
```

| Field         | Type                | What nanite does with it                                             |
| ------------- | ------------------- | -------------------------------------------------------------------- |
| `total`       | integer ≥ 0         | The page's `total`: every match under the query and all the Filters. |
| `next_offset` | integer ≥ 0 or null | The page's `next` cursor, as a string; `null` on the last page.      |
| `hits`        | list of Hit         | The page's Passages, in Soren's order.                               |
| `facets`      | object              | The Author, Era and Tradition options.                               |

A **Facet** is `{ key: string, name: string, count: integer ≥ 0 }`. nanite shows it as a Filter
option `{ value: key, label: name, count }`, in Soren's order. A **Tradition** is a Facet with an
optional `families: [Facet]`. nanite lists each tradition, then each of its families, labelled
`<tradition name> (<family name>)`, the form Soren uses in `tradition_labels`. Soren counts the
facets over the query and `source`, ignoring the author, era and tradition filters, and lists only
values with matches.

nanite does not read the `translations` or `sources` facets. The Type options are fixed (Writings
and Bible, with no counts), since Soren did not count by source when nanite was written.

A **Hit** is a passage's place (below) plus:

| Field     | Type   | What nanite does with it                                                                  |
| --------- | ------ | ----------------------------------------------------------------------------------------- |
| `snippet` | string | The Passage's summary: its `<b>` and `</b>` tags removed, then its HTML entities decoded. |

The snippet is HTML: the matched words in `<b>…</b>` and the rest escaped. nanite decodes `&amp;`,
`&lt;`, `&gt;`, `&quot;`, `&apos;`, `&nbsp;` and numeric references (`&#39;`, `&#x27;`), in one
pass, so `&amp;lt;` becomes `&lt;`, not `<`. An unknown named reference is left as it is.

### A passage's place

These fields come on each hit and on a full passage. nanite reads only these:

| Field              | Type            | What nanite does with it                                                                                |
| ------------------ | --------------- | ------------------------------------------------------------------------------------------------------- |
| `id`               | UUID string     | The Passage's ID, as it comes.                                                                          |
| `kind`             | string          | `note` adds ` (footnote)` to the title.                                                                 |
| `title`            | string          | The Passage's work; also its title when there is nothing better.                                        |
| `label`            | string          | The Passage's title, when not empty.                                                                    |
| `section_path`     | list of strings | Else the last non-empty entry is the title.                                                             |
| `by`               | string          | The Passage's author, as shown (a name, `anonymous`, `mixed authorship`, or a Bible's collection name). |
| `era_label`        | string or null  | The Passage's era; `null` when Soren does not know it (Bible verses).                                   |
| `tradition_labels` | list of strings | The Passage's traditions (`["Protestant (Lutheran)"]`); empty when unknown.                             |
| `where`            | string          | A full Passage's source line (`Confessions › Book I › Chapter 1`, `John 3:16 (CEB)`).                   |

Soren sends more (`source`, `credit`, `author_id`, `era`, `traditions`, `editorial` and others);
nanite ignores it. For an editorial Sefaria section, Soren's `by` reads `editorial matter, in a book
by X`, and nanite shows it as it comes.

### Statuses

| Soren answers                                           | nanite's `GET /v0/search` answers             |
| ------------------------------------------------------- | --------------------------------------------- |
| 200 with a body in the shape above                      | 200 with the page                             |
| 422 (a blank query, an unknown era or tradition)        | 400 `{"error":"This is not a valid search."}` |
| 200 with a body that fails the shape                    | 502 `{"error":"Search is unavailable."}`      |
| Any other status, including other 2xx, 404, 500 and 503 | 502 `{"error":"Search is unavailable."}`      |
| No answer: unreachable, or nothing within 10 seconds    | 502 `{"error":"Search is unavailable."}`      |

Soren answers 503 when its search index is missing and 500 when its database lacks a migration. Each
502 is logged by the API with the message `Search is unavailable` and its cause, unless the browser
went away first.

## `GET /api/passages/{id}`

The API calls it for `GET /v0/passages/:id`, but only when the ID is a UUID (hyphenated, in either
case; Soren reads both). Any other ID answers `{"passage": null}` without calling Soren, so nothing
but hex digits and hyphens ever reaches Soren's path. Soren answers 422 to anything not a UUID.

### What nanite reads

A passage's place (above), plus:

| Field  | Type   | What nanite does with it                                                                                                            |
| ------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `text` | string | The Passage's full text, as Soren sends it (plain text, not escaped; shown as Markdown). Its first 200 code points are the summary. |

nanite does not read `notes`, `previous_id`, `next_id` (UUIDs, like `id`) or `seq`.

### Statuses

| Soren answers                                        | nanite's `GET /v0/passages/:id` answers  |
| ---------------------------------------------------- | ---------------------------------------- |
| 200 with a body in the shape above                   | 200 `{"passage": {…}}`                   |
| 404 (no such passage)                                | 200 `{"passage": null}`                  |
| 200 with a body that fails the shape                 | 502 `{"error":"Search is unavailable."}` |
| Any other status, including other 2xx, 422 and 503   | 502 `{"error":"Search is unavailable."}` |
| No answer: unreachable, or nothing within 10 seconds | 502 `{"error":"Search is unavailable."}` |

## Not used yet

- `GET /api/sources` and `POST /api/search`: Soren's per-source search, with filters per source,
  an opaque cursor and structured errors. nanite's Search Collections will move to them.

- `GET /api/search/options` (every era and tradition): the search's own facets list the values that
  match.
- A passage's footnotes (`notes`) and its neighbours (`previous_id`, `next_id`).
- The `translations` facet and the `translation`, `work`, `notes` and `mode` parameters.
- The `sources` facet. Building the Type options from it, so Sefaria and the pseudepigrapha get Types
  of their own and each Type shows a count, is a follow-up.
