# Review round 3: public-repo-hardening (node: whole)

This round reviewed the changes from `99718f8` to `e1e817f`. I probed in a detached scratch worktree
at `e1e817f`, then removed it, and touched no tracked file.

VERDICT: APPROVE

## Round-2 findings

| Finding | Resolution | Re-check |
| ------- | ---------- | -------- |
| nit: symlinked YAML skipped silently | **Resolved.** `check-action-pins.mjs:32-37` keeps `isFile() \|\| isSymbolicLink()` entries, and a comment explains why. | I repeated my round-2 probe: a good `ok.yml` plus a `link.yml` symlink pointing at a tag-pinned file. The script printed `link.yml:2: "actions/checkout@v1" is not pinned…` and exited 1, where round 2 exited 0. A symlink to a pinned file passed with exit 0. |
| nit: SUMMARY said "three deliberate bugs" | **Resolved.** It now says "four". | I read the diff. |

## Re-runs at `e1e817f`

- **A2:** `pnpm -s check:actions` printed nothing and exited 0. PASS.
- **A4:** lines 2, 3 and 4 only, then `3 action reference(s) not pinned to a commit SHA.`, exit 1. The CRLF case is still caught (exit 1). PASS.
- **A5:** `/nonexistent` and a directory holding only `.txt` both print `No workflow files found under …` and exit 1. PASS.
- **`pnpm check:lint`:** `Checked 267 files … No fixes applied.` and `no-infos` passed, exit 0. `check:fmt` is clean.

## New edges, checked

All of these fail closed, which matches what the coordinator accepted:

- A symlink to a directory named `x.yml` throws `EISDIR` and exits 1.
- A dangling `l.yml` symlink throws `ENOENT` and exits 1.

## Nit (non-blocking)

`red-tests.md`'s new symlink row says "run by hand". Unlike bugs 1 to 4, it has no step in
`red-tests.sh`, so it is the one red test someone else can't rerun from a script. The green side
is covered by the new `criteria.sh` A4 case.

## Sound

- The code change is confined to the filter predicate. The reported paths, sort order and
  missing-directory guard are unchanged.
- The rest of the diff is evidence only.
