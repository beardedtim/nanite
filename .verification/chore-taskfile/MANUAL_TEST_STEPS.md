# Manual test steps: a Taskfile for every command

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/chore-taskfile/evidence.tar.xz -C .verification/chore-taskfile`.

Run every step from the repo root, with Docker running and [Task](https://taskfile.dev) installed.

## Setup

```sh
task setup
```

## Steps

1. `task --list`
   **Expect:** 36 tasks, each with a description, including `dev`, `check`, `verify`, `db:psql`,
   `db:reset`, `keycloak:export` and `sandbox`. (evidence: `task-list.log`)
2. `task services:up && task db:migrations`
   **Expect:** the stack is healthy, then a table listing `0001_notes.sql` with when it was applied.
   (evidence: `task-db:migrations.log`)
3. `task dev`, and in a second terminal `task api:manifest`
   **Expect:** the API logs `Listening on http://localhost:8787`, Vite logs
   `Local: http://localhost:5173/`, and `task api:manifest` prints
   `{"user":{"id":"…","name":"alice"},"sections":[{"id":"notes"},{"id":"assistant"}]}`.
   (evidence: `task-dev.log`, `task-dev-probe.log`)
4. Open `http://localhost:5173/notes` and sign in as alice / alice.
   **Expect:** the Notes page with Notes and Assistant in the header.
5. Press Ctrl-C in the `task dev` terminal.
   **Expect:** both servers stop; ports 5173 and 8787 are free (`ss -ltn | grep -E ':(5173|8787)'`
   prints nothing). Task reports the interrupted child with exit status 130.
6. `task test:pkg PKG=@nanite/lib`
   **Expect:** `Tests  6 passed (6)`. (evidence: `task-test:pkg.log`)
7. `task check`
   **Expect:** exits 0 with no warnings. (evidence: `task-check.log`)
8. `task --dry --yes db:reset` and `task --dry keycloak:export`
   **Expect:** the commands each would run, and nothing run. (evidence: `task-dry-runs.log`)

## Not covered

- `db:reset` and `keycloak:export` were only dry-run: running them deletes the dev database or
  rewrites `services/api/keycloak/nanite-realm.json`.
- `db:reset`'s confirmation prompt, `db:psql`, `services:logs` and `sandbox` are interactive and
  were not run.
- `verify` and `test:slow` (several minutes, Docker): `verify` runs `fmt`, `check` and `test:slow`,
  each checked or unchanged on its own.
- `preview`, `browsers`, `setup`, `services:down`, `keycloak:reload`, `lint:fix`.
