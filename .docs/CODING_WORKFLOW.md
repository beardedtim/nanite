# Coding Workflow

## Before Any Changes

All changes must go through a branch. Before doing any changes, cut a new branch.

## After Any changes

Once you have done your full changes, run `pnpm fmt` to format the repo with Prettier. Then ensure
that `pnpm code-check` returns `exit 0` and does not print any warnings, errors, etc. It also fails
if any file is not formatted.
