# Contract: Soren's MCP server, as nanite's Assistant reads it

Revision 2 · Frozen 2026-12-14 · Shared by nanite's Assistant service
([ADR 0012](adr/0012-the-assistant-reads-the-library-through-sorens-mcp-server.md)) and Soren's MCP
server, in Soren's own repo. What nanite reads from Soren over HTTP, for Search, is in
[`SOREN_CONTRACT.md`](SOREN_CONTRACT.md).

**This page is frozen while both builds run.** Neither side changes it alone. A change is a new
revision, agreed by the user, with a line in the changelog at the bottom, and both agents re-read
it. Each side builds and tests against this page only, never against the other side's code:
nanite against a fake MCP server written from this page, Soren against its own tests of this
page. The two meet in one end-to-end check at the end (see "Meeting").

## The rules

These are the rules of `.docs/SOREN_CONTRACT.md`, carried over:

- **Soren may add, not change.** nanite drops every key it does not read. A field nanite reads
  that is missing or of the wrong type makes that one tool call fail (the Model is told the tool
  failed); it never fails the Reply.
- **Soren's words, as they are.** Names, descriptions and the `instructions` text reach the Model
  unchanged.
- **IDs are Soren's passage UUIDs** (version 5, lowercase), the same IDs `GET /api/passages/{id}`
  takes and `POST /api/search` returns. A **source key** is the same key `GET /api/sources` lists,
  which is nanite's Collection ID. An **author key** is the value the `author` filter takes.
- **No sign-in, nothing about the User.** Soren checks nobody. nanite sends only what the Model
  asked for.
- **Optional fields are left out, never `null`**, except where a type below says `| null`.
- **Time limit.** nanite gives each tool call 10 seconds, then cancels it.

## Transport

- MCP over **Streamable HTTP**, at `POST /mcp` on Soren's existing API server (the same host and
  port as `/api/*`). For example, `http://localhost:8000/mcp`.
- **Stateless:** nanite may open a new session for each Reply. Soren keeps no state between calls,
  and may answer with plain JSON instead of an SSE stream.
- `serverInfo`: `{ "name": "soren", "version": "<Soren's version>" }`.
- Capabilities: `tools` only. No resources, prompts or sampling are needed.
- MCP protocol version: whatever the official Python SDK (`mcp`) and TypeScript SDK
  (`@modelcontextprotocol/sdk`) agree on at build time. nanite pins the TypeScript SDK; Soren pins
  the Python one.

## `instructions`

The `initialize` result's `instructions` string is **a short description of the corpus, written
for a language model**, at most 4,000 characters. nanite puts it in the Assistant's system prompt
as it comes, under a heading of nanite's. Soren builds it from its database at start (or caches
it), so it stays true as the corpus grows. It says:

1. What the corpus is, in one or two sentences.
2. Each source by key and name, with its passage count and what it holds.
3. The eras (key, name, years) and traditions (key, name), as the `era` and `tradition` filter
   values.
4. That `search_passages` is a **BM25 keyword search**, so queries should be a few distinctive
   words an author would have written (`grace merit predestination`), not questions, and that
   `mode: "phrase"` finds exact wording.
5. That author keys come from `find_authors`, not from guessing.

It names no tool other than the four below. When the search tables are missing (`index_missing`),
it says the corpus is not indexed yet, and the tools answer `unavailable`.

## Tools

Every tool:

- declares an `inputSchema` (JSON Schema) and an `outputSchema`. nanite offers the `inputSchema` to
  the Model without any `pattern`: Together decodes a call against the schema and reads a pattern as
  the whole string, so `"pattern": "\\S"` (not blank) let the Model write only one character. Soren
  still checks each call against its own schema;
- answers success as `structuredContent` (the object below) **and** the same object as JSON in one
  `text` content block;
- answers failure as `isError: true` with one `text` content block holding the JSON of
  `{ "error": { "code", "message" } }`. `message` is one English sentence for the Model to read.
  The codes are below.

| `code`           | When                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| `invalid_value`  | Arguments that break the `inputSchema`, a blank query, or a value a fixed-choice filter does not list. |
| `unknown_source` | A source key Soren does not have, or one listed twice.                                                 |
| `unknown_filter` | A filter key the source does not declare.                                                              |
| `invalid_cursor` | A cursor Soren did not make.                                                                           |
| `not_found`      | `read_passage`: no passage has that ID (it may have changed; search again).                            |
| `unavailable`    | The database is down or the search tables are missing.                                                 |

A value a **fixed-choice** filter does not list (for example `patristic` for `era`, whose keys are
like `300-600`) **is** an error: `invalid_value`, with a `message` that names the filter and the
value, so the Model can correct its call. A value of a choice filter with no fixed list (an author
key that does not exist) is **not** an error, as in `POST /api/search`: that source matches nothing.

### `search_passages`

Searches one or more sources, ranked as one query. It is `POST /api/search` with Model-sized
answers.

Input:

| Field     | Type                                             | Default                       |
| --------- | ------------------------------------------------ | ----------------------------- |
| `query`   | string, not blank                                | required                      |
| `sources` | list of `{ source, filters? }`, each source once | every source, with no filters |
| `mode`    | `"any"` \| `"all"` \| `"phrase"`                 | `"any"`                       |
| `limit`   | integer 1–20                                     | `8`                           |
| `cursor`  | string, a `next_cursor` from before              | the first page                |

`filters` is `{ <filter key>: <value> }`, a value being one non-blank string, keys as
`GET /api/sources` declares for that source. Footnotes are included (`notes: "include"`).

The `inputSchema` lists the source keys as an `enum`, and for each fixed choice filter its value
keys as an `enum`, so the Model sees them without a call. (Generated from Soren's source specs.)

Output:

```json
{
  "total": 214,
  "next_cursor": "eyJ2IjoxLCJvIjo4fQ",
  "hits": [
    {
      "id": "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
      "source": "ccel",
      "where": "Confessions › Book I › Chapter 1",
      "by": "Augustine of Hippo",
      "era": "Patristic",
      "traditions": ["Catholic"],
      "snippet": "Thou awakest us to delight in Thy praise; for Thou madest us for Thyself, and our heart is restless, until it repose in Thee."
    }
  ],
  "facets": {
    "ccel": {
      "author": [
        { "key": "augustine", "name": "Augustine of Hippo", "count": 41 }
      ],
      "era": [{ "key": "patristic", "name": "Patristic", "count": 120 }]
    }
  }
}
```

| Field               | Type            | Notes                                                                                                                           |
| ------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `total`             | integer ≥ 0     | Every match under the query and filters.                                                                                        |
| `next_cursor`       | string \| null  | `null` on the last page.                                                                                                        |
| `hits[].id`         | UUID string     | `read_passage` takes it; nanite cites it.                                                                                       |
| `hits[].source`     | string          | The request's source key.                                                                                                       |
| `hits[].where`      | string          | The passage's place, as `GET /api/passages` gives it (`John 3:16 (CEB)`).                                                       |
| `hits[].by`         | string          | An author's name, `anonymous`, `mixed authorship`, or a Bible's translation.                                                    |
| `hits[].era`        | string          | The era's **name**; left out when unknown (Bible verses).                                                                       |
| `hits[].traditions` | list of strings | Tradition **names**; empty when unknown.                                                                                        |
| `hits[].snippet`    | string          | **Plain text**, at most 300 characters: no HTML, no `<b>` tags, no entities.                                                    |
| `facets`            | object          | By source, then filter key: `{ key, name, count }`, as `POST /api/search` gives them, at most the top 10 values of each filter. |

### `read_passage`

One passage in full. It is `GET /api/passages/{id}`.

Input: `{ "id": "<UUID>" }` (any case).

Output:

```json
{
  "id": "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
  "source": "ccel",
  "where": "Confessions › Book I › Chapter 1",
  "by": "Augustine of Hippo",
  "era": "Patristic",
  "traditions": ["Catholic"],
  "text": "Great art Thou, O Lord, and greatly to be praised; …",
  "previous_id": "0b5f…",
  "next_id": "9a1c…"
}
```

`id`, `source`, `where`, `by`, `era`, `traditions` are as in a hit. `source` is the **request-side
key** (`bible`, not `biblegateway`), so it is the Collection ID nanite cites with. `text` is plain
text, at most 8,000 characters; a longer passage is cut at a word boundary and ends `…`.
`previous_id` and `next_id` are UUIDs, left out at a document's start or end. An ID with no
passage is `not_found`.

### `find_authors`

Finds author keys for the `author` filter.

Input:

| Field       | Type          | Default  |
| ----------- | ------------- | -------- |
| `name`      | string        | any name |
| `source`    | source key    | `ccel`   |
| `era`       | era key       | any era  |
| `tradition` | tradition key | any      |
| `limit`     | integer 1–50  | `20`     |

`name` matches an author's name or any alias, case and accents ignored, anywhere in the name
(`augustin` finds Augustine of Hippo). Only authors with at least one passage in `source` are
listed, most passages first.

Output:

```json
{
  "authors": [
    {
      "key": "augustine",
      "name": "Augustine of Hippo",
      "era": "Patristic",
      "traditions": ["Catholic"],
      "passages": 18234
    }
  ]
}
```

`era` is left out when unknown; `traditions` may be empty. An empty list is not an error.

### `describe_corpus`

The corpus in numbers, for "what do you have on…" questions. No input.

Output:

```json
{
  "sources": [
    {
      "key": "ccel",
      "name": "Christian Classics Ethereal Library",
      "description": "…",
      "passages": 812345,
      "filters": [
        {
          "key": "era",
          "name": "Era",
          "kind": "choice",
          "values": [
            { "key": "patristic", "name": "Patristic", "passages": 300000 }
          ]
        },
        { "key": "author", "name": "Author", "kind": "choice" }
      ]
    }
  ]
}
```

A filter's `values` (with counts) are listed for fixed choices only, as in `GET /api/sources`.

## Meeting

When both sides are built, nanite's `task assistant:soren-check` connects to `SOREN_MCP_URL`,
lists the tools, calls each one with the examples on this page (a query of `grace`, an ID from the
first hit, a name of `augustin`), and validates every answer with nanite's schemas. It is the one
place the two builds are checked against each other; it needs a running, indexed Soren.

## Changelog

- Revision 1 (2026-12-14): approved and frozen.
- Revision 2 (2026-12-14, agreed by the user): in `search_passages`, a value a fixed-choice filter
  does not list is an `invalid_value` error with a descriptive message, instead of matching
  nothing. Unknown author keys still match nothing.
