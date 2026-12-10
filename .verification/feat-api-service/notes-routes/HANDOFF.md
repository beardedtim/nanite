# Hand-off notes from notes-routes

## For `http-notes-contract`

- `createApi(...).routes` lists exactly `GET /notes`, `GET /notes/:id`, `PUT /notes/:id`,
  `DELETE /notes/:id` (the notes routes are a sub-app mounted with `app.route("/notes", …)`; Hono
  joins the paths, and no `ALL` middleware entry exists yet). Strict routing: `/notes/` (trailing
  slash) is not `/notes`, and `PUT /notes/` matches nothing, so it is a 404 "No such route.".
- Status behaviour the adapter relies on:
  - `GET /notes` → 200, a JSON array, any order.
  - `GET /notes/:id` → 200 with the note, or 404 `{"error":"No such note."}` for an unknown ID and for
    any `:id` that is not a UUID (`"missing"`, `"a"`). It never answers 500 for a bad ID.
  - `PUT /notes/:id` → 204 with an empty body. 400 `{ "error": string }` when:
    - the body is not JSON: `"The body is not JSON."`;
    - the body fails the schema: `z.prettifyError` text, e.g. `"✖ Invalid UUID\n  → at id"`, or
      `"✖ IDs must be lowercase\n  → at id"`, or an `Invalid ISO datetime` line `→ at createdAt`;
    - `body.id` differs from `:id`: `"The note's ID does not match the ID in the path."`;
    - the body holds something Postgres cannot store or would give back changed (checked in every
      string and field name, at any depth), or a field named `__proto__`. Exact texts:
      - `"✖ Postgres cannot store a NUL character (U+0000)\n  → at title"`
      - `"✖ Text must be well-formed Unicode (it holds a lone surrogate)\n  → at title"`
      - `"✖ Postgres cannot store a NUL character (U+0000) (in a field name)\n  → at [\"a\\u0000\"]"`
      - `"✖ A field cannot be named __proto__\n  → at __proto__"`
      - `"✖ Postgres cannot store year 0000\n  → at createdAt"`
  - `DELETE /notes/:id` → 204, also for an unknown or malformed ID.
  - `GET` and `DELETE` match the ID case-insensitively (Postgres compares `uuid` values): `GET` of the
    uppercase form of a stored ID answers 200 with the note, whose `id` comes back lowercase, and
    `DELETE` of the uppercase form deletes it. Only `PUT` insists on lowercase.
  - Anything else → 404 `{"error":"No such route."}`; any thrown failure → 500
    `{"error":"Something went wrong."}` and `log("Request failed", cause)`.
- What `PUT` accepts: `id` a **lowercase UUIDv7**; `title`, `body` strings; `createdAt`,
  `updatedAt` exactly `toISOString()` form (3 fractional digits, `Z`; offsets and other precisions are
  400). Any other field must be JSON and is kept. So the suite's fixtures must use lowercase UUIDv7
  IDs and `toISOString()` timestamps; `noteToStore` alone does not enforce the ID rule, so a suite test
  that saves a non-UUIDv7 ID through the HTTP adapter gets a 400 from the API.
- Notes come back as `{ ...unknownFields, ...known }`: equal as values, but unknown fields come first
  in the JSON (use `toStrictEqual`, not string comparison).
- The 400 `error` text already starts with `✖`, so the adapter's
  ``Note "<id>" cannot be saved:\n<error>`` matches the shape `noteToStore` produces.
- The service's dev database is `services/api/compose.yaml` (project `nanite-api`, port 9999); the
  contract test does not need it.
