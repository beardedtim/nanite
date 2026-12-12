# Red tests: api-manifest

Script: `red-tests.sh` (run from the repo root). Output: `red-tests.log`. Each case backs the file up in a
`mktemp -d` folder, applies one bug, runs `test/v0.test.ts`, restores, and checks with `cmp`.

| Case | Bug | Tests that went red | Restore |
| ---- | --- | ------------------- | ------- |
| A | `manifest.ts` leaves out `{ id: "assistant" }` | every 200-body test (7), e.g. `answers the Manifest of the user the token belongs to`: `expected { user: { …(2) }, …(1) } to strictly equal { …, sections: [ …(2) ] }` | byte-identical |
| B | name always `sub` (ignores `preferred_username`) | `answers the Manifest of the user the token belongs to` (1 failed, 24 passed) | byte-identical |
| C | empty `preferred_username` accepted | `names the user by their sub when the token has an empty preferred_username` (1 failed) | byte-identical |
| D | non-string `preferred_username` accepted | `names the user by their sub when the token has a preferred_username that is not text` (1 failed) | byte-identical |
| E | `authedRoutes` lets a request with no valid token through | all 11 `answers 401 to …` on `/v0/manifest`, and the unknown-path 401s | byte-identical |
| F | route registered at `/manifests` instead of `/manifest` | every 200 test (8): `expected 404 to be 200` | byte-identical |
| G | verifier swallows key-set errors (401 instead of 500) | both `answers 500 and logs why …` on `/v0/manifest`: `expected 401 to be 500` | byte-identical |
| H | a missing `preferred_username` (undefined) used as the name | `names the user by their sub when the token has no preferred_username`, and the three scheme tests (default token has no `preferred_username`) | byte-identical |

All eight cases end `restored: byte-identical`. The script sets a failure flag and exits 1 when any case stays green (vitest exit 0), cannot apply its bug, or fails to restore; this run ended `== all cases went red and were restored`, `script exit=0`. A throwaway copy with a no-op bug (made in `mktemp -d`) printed `STAYED GREEN` and exited 1, showing the flag works.
