# Review 2: b4-notes-result

VERDICT: APPROVE

## Round 1 findings

1. **should-fix, localStorage `JSON.stringify` inside `fromStorage`: resolved.**
   - **The fix:** `save` now builds `const text = JSON.stringify(entry)` before `fromStorage`, with
     a comment saying why (`localStorageNotesRepository.ts:197-202`).
   - **New test:** "rejects instead of reporting an outage when a note cannot be written as JSON"
     expects `rejects.toThrow(TypeError)` and checks that nothing was written.
   - **Probe, re-run:** `save({ ...aNote({ id: "a" }), extra: 1n })` now rejects with
     `TypeError: Do not know how to serialize a BigInt`.
   - **Red run (r17), reproduced:** I moved the stringify back inside the callback in a scratch
     copy, and exactly that test failed (1 of 34).
2. **should-fix, HTTP `JSON.stringify` inside the `send` try: resolved.**
   - **The fix:** `request()` builds `init` before the `try`, and only `await send(...)` sits
     inside it.
   - **New contract test:** "rejects instead of reporting an outage when a note cannot be written
     as JSON".
   - **Probe, re-run:** the same note now rejects with the `TypeError`. r18 is recorded in
     red-tests.md; I didn't reproduce it.
3. **nit, a body that fails while being read was reported as `unreadable`: resolved.**
   - **The fix:** `read()` now does `response.text()`, where a rejection is `unavailable` ("GET
     /notes could not be read: …"), then `JSON.parse`, where a failure is `unreadable`.
   - **New contract test:** "reports a body that fails while it is read as unavailable".
   - **Probe, re-run:** a stream that errors partway through now gives `unavailable`, and a
     non-JSON body (`<html>`) still gives `unreadable` with the old detail.
4. **nit, long comment lines: resolved.** `createNote.ts` and `updateNote.ts` doc comments are
   rewrapped within 80 columns.

## New findings

None.

## Checks, run by me

- `timeout 300 pnpm code-check`: exit 0, with no diagnostics. Tests: lib 6, components 34,
  use-cases 239, adapters 130 (one more than round 1: the localStorage test), widgets 41,
  features 71, app-web 46.
- `pnpm test:slow`: exit 0. services/api 47, adapters contract 23 (two more than round 1: the
  stringify case and the body-read case).
- The probes and the r17 reproduction ran in a scratch copy, which I have deleted. The worktree's
  file list is unchanged since round 1.

Everything listed as sound in REVIEW-1 still holds. The rest of the diff didn't change.
