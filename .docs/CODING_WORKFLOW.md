# Coding Workflow

## Before Any Changes

All changes must go through a branch. Before doing any changes, cut a new branch.

## After Any changes

Once you have done your full changes, run `pnpm fmt` to format the repo with Prettier. Then ensure
that `pnpm code-check` returns `exit 0` and does not print any warnings, errors, etc. It also fails
if any file is not formatted.

Changes that touch a service or its client adapters also need `pnpm test:slow`, with Docker running.
The `AGENTS.md` nearest the change says which paths count.

## Evidence

Evidence for a change lives in `.verification/<branch>/`, with slashes in the branch name turned
into `-`. Before you commit it, pack it:

```sh
scripts/pack-evidence.sh .verification/<branch>
```

Only what a person looks at stays as files: visual evidence (images, videos, terminal recordings)
anywhere in the folder, and the folder's top-level `MANUAL_TEST_STEPS.md` for the whole change.
Everything else (logs, reports, reviews, scripts, each part's own steps) goes into
`evidence.tar.xz` in that folder. Running the script again merges new files into the archive. To
read the archive, extract it in place; the extracted files are not committed:

```sh
tar -xJf .verification/<branch>/evidence.tar.xz -C .verification/<branch>
```

`pnpm check:evidence`, part of `code-check`, fails on any committed or staged file under
`.verification/` that breaks this layout, and names the command that packs it.

Why: the logs and Markdown are there to rerun and audit, not to read in a diff. Packed, a change's
evidence is one file a reviewer can open when they want it, and the screenshots and steps they do
read are not buried among hundreds of logs.

## CI

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every pull request and every push
to `main`: each check in `code-check` as its own job, and `pnpm test:slow` on every change, not only
service changes. The `gate` job passes only when all of them pass, and it is the one check that
`main` requires before a merge. A new check goes in `code-check` and in a job of its own that `gate`
needs.

The one exception is the `zizmor` job, the one check that runs in CI but not locally (through
`code-check` or `test:slow`). It audits the workflows themselves, only matters for what runs on
GitHub, and is a Python tool rather than an npm package, so it runs in CI only. `check:actions` covers
the most common workflow mistake, an unpinned action, locally.
