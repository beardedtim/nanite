# Manual test: Search and Passages against a Soren with stable IDs

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/fix-soren-uuid-passage-ids/evidence.tar.xz -C .verification/fix-soren-uuid-passage-ids`.

Needs Soren's stable passage IDs (Soren's `.scratch/stable-ids/PLAN.md`, item E) on Soren's
`main`. Against an older Soren, every search answers "Search is unavailable" (its IDs are row
numbers): ship this with E, not before.

1. In Soren's repo: `task up`, `task dev -- index all` (applies migration 0007 and rebuilds), then
   `task api`.
2. Check Soren gives UUIDs:
   `curl -s 'localhost:9900/api/search?q=grace&source=bible&limit=1' | jq -r '.hits[0].id'`
   prints a UUID like `ff51d0b4-42a3-5686-b955-ea77a043e2a3`.
3. In nanite: `task dev`, then `task api:search -- grace`. Expect 200, each Passage's `id` a UUID.
4. Open the web app, sign in, search "grace" and open a Passage: its full text shows.
5. Take that Passage's ID and ask the API for it in uppercase:
   `GET /v0/passages/<ID in uppercase>` answers the same Passage.
6. `GET /v0/passages/4242` answers `{"passage": null}` and Soren's log shows no request for it.
7. In Soren: `task dev -- index bible --force`, then reopen the Passage from step 4 in the open
   panel (or by its ID): it still opens.
