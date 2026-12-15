# Manual test steps: an Assistant that knows the library (plan Parts A to D, and part of E)

Everything runs from the repo root on `feat/assistant-corpus`. The logs, scripts and each piece's
own steps are packed in `evidence.tar.xz`; extract them first (see below). Each piece's folder
(`open-search/`, `lookups-client/`, `passage-alone/`, `library/`, `citations/`) has its own
`MANUAL_TEST_STEPS.md` with more steps.

## Setup

```sh
pnpm install
pnpm --filter @nanite/app-web exec playwright install chromium   # first run on a machine only
task services:up                                                 # Docker must be running
```

Steps 5–7 need Soren running, migrated and indexed, with its HTTP API and `/mcp` on :9900. Run
browser test suites one at a time: two at once make test files fail to import on this machine.

## Steps

1. `pnpm code-check; echo exit=$?`
   **Expect:** `exit=0`, no warnings; tests lib 6, components 44, use-cases 455, adapters 315,
   widgets 121, features 108, web 135. (evidence: `final/code-check.log`)

2. `pnpm test:slow; echo exit=$?`
   **Expect:** `exit=0`; services/api 210, services/assistant 152, packages/adapters 68.
   (evidence: `final/test-slow.log`)

3. `bash .verification/feat-assistant-corpus/library/manual-run.sh`
   **Expect:** exit 0; the Assistant service against the fake Soren MCP server: `Library: Soren at
   http://127.0.0.1:8822/mcp`; `look up grace` gives one whole `lookup` chunk labelled `Searched
   “grace” in the library: 217 matches` and a citation `[Confessions › Book I › Chapter 1](passage:ff51d0b4-…)`;
   a follow-up whose `previous` holds the Lookup answers `HTTP 200`; with the fake stopped, a
   `Could not search the library` Lookup and a finished Reply; unset URL → `Library: none (…)`; a
   bad URL → `SOREN_MCP_URL must be an http or https URL.` (evidence: `library/ORCH/step1.log`)

4. `bash .verification/feat-assistant-corpus/final/criteria-greps.sh`
   **Expect:** the amended ADR 0011 bullet and Glossary **Launch**; `SOREN_MCP_URL` in four docs; the
   Glossary's **Soren**, **Lookup** and **Citation**; Soren's MCP answer fields only in the fake, the
   wire and their readers; `contract == Revision 2 snapshot`; the contract in `.docs/` with four
   links. (evidence: `final/criteria-greps.log`)

5. `task assistant:soren-check -- --url http://127.0.0.1:9900/mcp`
   **Expect:** six `ok` lines (`instructions`, the four tools, one call of each) and
   `Soren matches the contract.`; exit 0. (evidence: `citations/ORCH/step9.log`)

6. Start the stack with the library on and the fake Model (no key is used):
   `setsid env SOREN_MCP_URL=http://127.0.0.1:9900/mcp TOGETHER_API_KEY= task dev > dev.log 2>&1 < /dev/null & PID=$!`,
   wait until `dev.log` shows `Library: Soren at http://127.0.0.1:9900/mcp` and :5173 answers, then
   `PORT=5173 bash .verification/feat-assistant-corpus/final/real-soren-run.sh`.
   **Expect:** exit 0 and these lines (the Passages depend on Soren's index; these are from Soren
   `0.1.0`'s index on 2026-12-14):
   - `wide, Lookups toggle: "▸Looked in the library · 1 step", expanded false`
   - `wide, Lookup lines: ["•Searched “grace” in the library: 83239 matches"]`
   - `wide, citation: "Commentary on the Whole Bible Volume V (Matthew to John) › John › Chapter I", href passage:2a269952-…, title "Open Commentary on …"`
   - `wide, after the citation: URL unchanged true, …, search box 0` (the Passage alone)
   - `wide, back from Notes, Passage still shown: "Chapter I"`
   - `wide, after Close passage, Workspace count: 0`
   - `wide, Launch line: "…Opened Search for “grace” in Christian Classics Ethereal Library"`
   - `wide, citation with a Search shown: search box still there 1, Close passage 1`
   - `wide, after closing it: Workspace 1, results shown true`
   - `phone, tabs: ["Chat","Commentary on the Whole Bible Volume V (Matthew to John) › John › Chapter I"], …`
   - `phone, page scrollWidth/clientWidth: 390/390`

   Open `final/real-0*.png`: the Lookups group closed and open, the Passage alone, the narrowed
   Search, a citation in the Search's panel, the results after closing it, and the phone with the
   Workspace tab selected and its long label cut with "…". Then `kill -- -$PID`.
   (evidence: `final/real-soren-run.log`, `final/real-0*.png`)

7. With the stack from step 6 and your Together AI key in `services/assistant/.env` (drop
   `TOGETHER_API_KEY=` from the command), by hand at http://localhost:5173 as `alice`:
   ask "What did Augustine say about grace?", then "Show me Wesley on perfection", then stop Soren
   and ask again.
   **Expect:** Lookups, an answer with clickable citations that open their Passages; a Search
   narrowed to Wesley; with Soren stopped, an answer saying the library cannot be reached and no
   failed Reply. **Not run in this change** (it is Part E's manual run, the user's).

## Reading the packed evidence

```sh
tar -xJf .verification/feat-assistant-corpus/evidence.tar.xz -C .verification/feat-assistant-corpus
```

## Not covered

- Step 7: the real Together AI model choosing and chaining Soren's tools, and Soren stopped
  mid-Conversation in the running app (covered by slow tests against the fake).
- Light and dark themes judged by eye.
- That the screen keeps `resolveCitation`'s identity while a Reply streams (guarded by a widget test
  and a use-case test, not by a screen test).
