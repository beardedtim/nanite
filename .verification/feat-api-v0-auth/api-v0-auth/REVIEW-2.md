# Review, round 2: node `api-v0-auth`

VERDICT: APPROVE

## Earlier findings

1. **nit, `services/api/src/auth/authedRoutes.ts`: case-sensitive scheme, one space only.**
   **Resolved.**
   - Line 8 is now `/^Bearer +(?<token>\S+)$/iu`, with a comment citing RFC 9110 §11.1.
   - New tests send `bearer`, `BEARER` and `Bearer` followed by two spaces. Each expects 200 with
     the user's ID.
   - Other schemes are still refused: the `Basic` test (red § C) still passes, and `Basic <token>`
     got 401 on the live API.
2. **nit, `services/api/src/auth/verifyToken.ts`: non-string `sub`.** **Resolved.**
   - Line 70 is now `typeof payload.sub !== "string" || payload.sub === ""`.
   - A new 401 case, "a token whose sub is not text", signs `sub: 123`.
   - `tokens.ts` widened `claims` to `Record<string, unknown>` so that test can be written without a
     cast.

No new findings.

## What I ran

- **`timeout 300 pnpm code-check`** in the worktree, run alone: **exit 0**.
  - Prettier clean, Biome no diagnostics, types clean.
  - Every suite passed: use-cases 133, components 34, adapters 67, widgets 39, features 60,
    apps/web 33.
- **Red checks, reproduced in a scratch copy** (since deleted):
  - **§ S:** with the regex put back to `/^Bearer (?<token>\S+)$/u`, the 3 new scheme tests fail and
    the run reports `3 failed | 21 passed (24)`.
  - **§ U:** with the check put back to `payload.sub === undefined || payload.sub === ""`, "a token
    whose sub is not text" fails and the run reports `1 failed | 23 passed (24)`.
  - Both match `red-tests.md`.
  - With the code restored, all 24 pass.
- **Manual step 5 (new)**, on port 5202:
  - `Authorization: bearer <token>` answers 500 `{"error":"Something went wrong."}` and logs
    `ECONNREFUSED`, as the step says.
  - `Basic <token>` answers 401.
  - I stopped the API afterwards; 5202 is free.
- **Evidence:**
  - `test-slow.log` shows services/api 47 passed and adapters 20, with exit 0.
  - `SUMMARY.md` and `MANUAL_TEST_STEPS.md` step 9 both state 47, which matches.
  - `SUMMARY.md` now lists both review fixes, each backed by evidence.
  - The other manual steps were renumbered consistently.
