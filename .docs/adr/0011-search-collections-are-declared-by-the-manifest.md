# Search Collections are declared by the Manifest

Until now the web app knew Soren's shape: the port, the HTTP adapter, the Filter picker and the Search feature each named exactly four Filters (Type, author, era, tradition). A Filter the API added was dropped, and one it removed made every Search fail. Soren now describes its sources and their filters (`GET /api/sources`) and searches several sources at once with filters per source (`POST /api/search`).

- **The Manifest lists Collections.** Each is a body of Passages the User can search, with a label, a description and the Filters it offers, each of a declared kind: a choice, a number range or free text. The API builds them from Soren's `GET /api/sources`, one Collection per Soren source, all of them for now. Which Collections exist is the API's decision; narrowing them is an API change only.
- **The UI draws what the Manifest declares.** The Collection picker, the Filters panel, its chips and a control per Filter kind are generic. A Collection the app has never heard of is shown; a Filter of a kind it does not know is dropped alone, so a newer API never breaks an older app.
- **Filters belong to a Collection.** A Search covers one or more Collections, each with its own Filters, and each Filter value carries its kind. The Filters panel has one section per chosen Collection, and each chip names its Collection when several are chosen.
- **A new Search covers every Collection.** The User narrows it by unticking Collections. The last Collection cannot be unticked. An Assistant's Launch may name Collections, each with its Filters (amended: it first carried only a query). The app searches those the Manifest still lists, with only the Filters they declare, as for any Search; a Launch that names none, or none that fit, covers every Collection. The API sends the Manifest's Collections with each Reply request, so the Assistant knows what it can name.
- **The API merges, Soren ranks.** `POST /v0/search` sends every chosen Collection to Soren's `POST /api/search` in one request, and Soren ranks them in one BM25 query. The browser shows one list.
- **The API passes Soren through.** Collection names, descriptions and option names are Soren's, as Soren sends them. The API caches `GET /api/sources` in memory for 5 minutes and keeps the last good list when a refresh fails. When it has never reached Soren, the Manifest lists no Collections and Search shows it is unavailable; the Manifest itself never waits on Soren (ADR 0005).
- **A Passage is found by its Collection and ID.** `GET /v0/collections/:collectionId/passages/:id`, with Soren's stable UUIDs, so a reference to a Passage can be stored later.

## Considered Options

- **Keep a fixed Type Filter and add Filters one by one.** We rejected it: each Filter Soren adds would need a change in every layer of the web app, as each did before.
- **An allowlist of Soren sources in the API's config.** Not needed yet; the API lists every source. It stays possible, as an API change only.
- **nanite's own labels for Soren's sources** ("Church Fathers"). We chose Soren's wording, passed through, so Soren stays the one place a source is described.
- **Merge results in the browser, one request per Collection.** We rejected it: one ranking across Collections is a search engine's job, and Soren already does it in one query.

## Consequences

- The Glossary drops **Type**: Writings and Bible are two Collections, not values of a Filter. Sefaria and the pseudepigrapha become Collections of their own with no nanite change.
- `GET /v0/search` and `GET /v0/passages/:id` are gone; the web app was their only client.
- Soren declares only choice Filters today. The range and text controls are proven on the in-memory adapter until Soren adds its `year` filter.
- If the API changes a Filter's kind, values the User had set are dropped quietly. Filters are not stored across Sessions, so this is accepted.
- The Collections are the same for every User, as the Sections are today.
