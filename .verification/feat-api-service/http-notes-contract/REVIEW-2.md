VERDICT: APPROVE

# Review 2: http-notes-contract

Every round-1 finding is resolved, and this round raises no new findings. All three check commands pass. I reproduced the `%2E` claim and breaks 8, 9 and 10 myself.

## Check commands (run by the reviewer in the worktree, unpiped)

| Command | Exit | Notes |
| --- | --- | --- |
| `timeout 600 pnpm code-check` | 0 | No warnings and no infos. Adapters browser project: 67 passed. |
| `DOCKER_HOST=unix:///nonexistent timeout 600 pnpm code-check` | 0 | No `\|contract\|` test ran. |
| `timeout 900 pnpm test:slow` | 0 | services/api 23 passed. Adapters contract 20 passed. |

The known Chromium flake did not happen.

## Round-1 findings

1. **should-fix, step 5's Expect: resolved.**
   - `MANUAL_TEST_STEPS.md` step 5 now says every result line after the `API: …` line ends `-> rejected: fetch failed`. The exception is `save({ id: '' })`, which prints the `cannot be saved` / `✖ Too small…` refusal.
   - That matches the output I got in round 1 against the closed port.
   - `manual-run.log` now holds all 9 result lines for step 5, and step 6's `down -v` output.
2. **nit, dot-segment IDs: resolved, by a better fix than the one I suggested.**
   - My round-1 suggestion was wrong. WHATWG URL parsing treats `%2e` (any case) as a dot segment too.
   - I reproduced it with `new Request("http://api.test/notes/" + p).url`:
     - `%2E` becomes `/notes/`;
     - `%2e%2E` and `.%2e` become `/`;
     - `%252E`, `a.` and `...` stay as they are.
   - Relative `/api` bases behave the same.
   - The adapter (`httpNotesRepository.ts:13`, `:116`, `:132`, `:149`) now answers `.` and `..` without a request:
     - `get` resolves `undefined`;
     - `delete` resolves;
     - `save` rejects with `Note "." cannot be saved:\n✖ An ID cannot be "." or "..": it cannot go into a URL path.`, which has the shared shape.
   - Only exact `.` and `..` need this. `encodeURIComponent` turns `/` into `%2F` and `%` into `%25`, so no other ID can form a dot segment.
   - I reproduced break 8 (both early returns removed in `get` and `delete`). The two "finds nothing for . / .. and deletes it as done" tests fail, caused by `the client uses a route the API does not offer: GET /notes/`. 18 of 20 pass.
   - I reproduced break 9 (the `save` check disabled). Both "refuses to save a note with the ID . / .." tests fail, with `PUT /notes/` and `PUT /` named as routes the API does not offer.
3. **nit, any 404 resolves `undefined`: resolved as a hand-off note.**
   - HANDOFF.md says so, and says why the contract test cannot catch it.
   - The plan's Follow-up has an entry for deciding it when `apps/web` switches.
4. **nit, a non-JSON 2xx body: resolved.**
   - `read` (`httpNotesRepository.ts:42-48`) now rejects with `GET <path> sent what this app cannot read as notes: the body is not JSON.` and keeps the cause.
   - I reproduced break 10 (the `try`/`catch` removed). "rejects with its own message" fails with `Unexpected token '<', "<html>" is not valid JSON`. 19 of 20 pass.
   - The test uses a stub `fetch`, not `recording`. That is right: the API never sends such a body, and the test records no route.
5. **Deviation 4 (Node globals), the follow-up: recorded.**
   - The `red-tests.md` "Not a red test" section and HANDOFF.md now say the leak is new on `feat/api-service`, from `services-layer`, and absent on `main`.
   - PLAN.md Follow-up has a repo-wide entry for the source-only tsconfig fix.

## Also checked this round

- Manual step 1 now expects `Tests  20 passed (20)` and names the new tests. That covers the dot-ID and non-JSON behaviours, which only tests can reach. Step 9 expects 20 as well. Both match my `test:slow` run.
- The new dot-ID tests sit before "offers no route that no client adapter uses", which is still the file's last test. They record into the same `used` set.
- Each break was restored byte-identically (`cmp`).
- `SUMMARY.md` is still missing, because the harness blocked the write. As the coordinator said, I did not judge that as a finding.

## Process note

I applied every break in a scratch worktree, which I then removed. The node's worktree is unchanged except for this file. I started no dev server and no dev database this round. The only containers were the ones the test runs started for themselves, with their Testcontainers reaper. I stopped no process.
