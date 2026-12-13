# Manual test steps: pack verification evidence into one archive per folder

Every evidence folder under `.verification/` now keeps only its visual evidence (images, videos,
terminal recordings) and its top-level `MANUAL_TEST_STEPS.md` as files. Everything else is in
`evidence.tar.xz` in the same folder. `scripts/pack-evidence.sh` packs a folder, and
`pnpm check:evidence` (part of `code-check`, and its own CI job) fails on anything left loose.

## Setup

```sh
pnpm install
```

GNU `tar` and `xz` must be on the path (standard on Linux).

## Steps

1. `find .verification -type f ! -name '*.png' ! -name '*.jpg' ! -name '*.webm' ! -name '*.cast' | sort`
   **Expect:** only `evidence.tar.xz` and `MANUAL_TEST_STEPS.md`, one of each per folder (no
   `MANUAL_TEST_STEPS.md` in `fix-browser-packages-no-node-globals`, which never had one).
2. `tar -tJf .verification/feat-chat/evidence.tar.xz | head`
   **Expect:** the logs and Markdown that used to sit loose in that folder, such as `LOG.md` and
   the per-step folders.
3. Open `.verification/feat-chat/MANUAL_TEST_STEPS.md`.
   **Expect:** under its title, one line saying the logs, reports and scripts it cites are packed in
   `evidence.tar.xz`, with the command to extract them. The rest of the file is unchanged.
4. `bash .verification/chore-pack-verification-evidence/verify-lossless.sh` (after extracting this
   folder's archive, step 7)
   **Expect:** `checked=1026 loose-identical=172 steps-with-pointer-only=9 archived-identical=845 bad=0`
   and exit 0: every file `main` had under `.verification/` is either still loose and identical, or
   identical inside its folder's archive; the 9 steps files differ only by that one line.
5. `pnpm check:evidence; echo "exit=$?"`
   **Expect:** no output, `exit=0`.
6. `echo x > .verification/feat-chat/stray.log && git add -f .verification/feat-chat/stray.log && pnpm check:evidence; echo "exit=$?"`
   **Expect:** `.verification/feat-chat/stray.log: not packed`, the line
   `scripts/pack-evidence.sh .verification/feat-chat`, and `exit=1`. Undo it:
   `git rm -q --cached .verification/feat-chat/stray.log && rm .verification/feat-chat/stray.log`.
7. `tar -xJf .verification/chore-pack-verification-evidence/evidence.tar.xz -C .verification/chore-pack-verification-evidence`
   **Expect:** this change's logs and scripts appear beside this file. `git status` lists them as
   untracked, and `pnpm check:evidence` still exits 0, since they are not staged. Delete them
   afterwards, or run `scripts/pack-evidence.sh .verification/chore-pack-verification-evidence`,
   which packs them back with nothing to commit.
8. `pnpm code-check; echo "exit=$?"`
   **Expect:** `exit=0`, no warnings, the same test counts as `main` (587).

## Not covered

- The new CI job runs only on GitHub; locally it is the same `pnpm check:evidence`.
- Packing on macOS: the script relies on GNU tar's `--verbatim-files-from`; BSD tar may refuse it.
