# Manual test steps: `randomIds` draws lowercase UUIDv7 IDs

## Setup

Node 24 or later (it strips TypeScript types, and `ids.ts` has only type imports). Run every command
from the worktree root. No install, seed data or dev server is needed.

## Steps

1. `node .verification/feat-api-service/uuidv7-ids/draw-ids.mjs; echo exit=$?`

   The script imports the real `packages/adapters/system/ids.ts`, draws 5 IDs 5 ms apart, and prints
   each ID with whether it matches
   `^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`.

   **Expect:** 5 lines like `01a25e4f-0ca9-75e5-8947-80ce228e6b3d uuidv7`. Every line ends in
   `uuidv7` (never `NOT-UUIDV7`). In each ID the third group starts with `7` (`75e5` above), and the
   first two groups (`01a25e4f-0ca9`) grow from line to line. Then `sorted equals drawn: true` and
   `exit=0`.

2. `cd packages/adapters && pnpm exec vitest run system/ids.test.ts`

   **Expect:** `Tests  3 passed (3)`.

## Not covered

- Order among IDs drawn in the same millisecond: it is random by design (RFC 9562 §5.7 without the
  optional counter), and nothing here checks it.
- Notes already saved in localStorage keep their v4 IDs; these steps do not look at stored data.
