# Red tests: b8-docs-sweep

None. This node changes docs and comments only, and adds or tightens no test.

The one comment that states new behaviour (`scriptedAssistant.ts`: an invalid script ends quietly
when `signal` has already aborted) was checked against the code with a temporary probe test,
deleted afterwards: `scripted-invalid-preaborted-probe.log` (2 passed: rejects when not aborted;
resolves to `[]` when pre-aborted). `git status` after the run showed no probe file left.
