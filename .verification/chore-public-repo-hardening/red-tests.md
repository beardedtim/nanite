# Red tests

The pin check has no Vitest suite (plan, Decision 9). Its checks are the criteria commands, so each
was shown to notice a deliberate bug. Script: `red-tests.sh`; output: `red-tests.log`.

| Bug | Check that notices | What it showed | Restore |
| --- | ------------------ | -------------- | ------- |
| SHA regex accepts 7–40 hex chars | A4 (short SHA) | the `actions/checkout@3d3c42e` line disappears; `1 action reference(s)` instead of 2 | `cmp` identical |
| Trailing `# vX` comment not stripped | A2 (repo passes) | `12 action reference(s) not pinned`, exit 1, on the real `.github` | `cmp` identical |
| Split on `\n` only (review round 1) | CRLF case in `criteria.sh` A4 | intact: `crlf.yml:2 … "actions/checkout@v1"`, exit 1; broken: no output, exit 0 | `cmp` identical |
| Symlinks dropped by `isFile()` only (review round 2; run by hand) | symlink case in `criteria.sh` A4 | intact: `link.yml:2 … "actions/checkout@v1"`, exit 1; broken: `No workflow files found under …`, the linked file never read | `cmp` identical |
| Missing-directory guard removed | A5 | `/nonexistent` exits 0 with no output | `cmp` identical |

A6 also shows `pnpm code-check` going red (exit 1) on a tag pin in the real `ci.yml`, restored with
`cmp` (`criteria.log`).
