# Review round 1: keycloak-dev

VERDICT: APPROVE

## Findings

- **nit** `services/api/compose.yaml:38-42`: the export recipe runs the container as the image's
  `keycloak` user (uid 1000). It has to open the H2 copy for writing and write
  `services/api/keycloak/nanite-realm.json`. On a host where the checkout and `/tmp` copy belong to
  another uid, H2 cannot take its lock or the export cannot write the file, so the recipe fails with
  a permission error. Already listed under "Unverified" in `SUMMARY.md`. A one-line warning in the
  comment would help; it is not needed for this node.
- **nit** `MANUAL_TEST_STEPS.md:12` and `compose.yaml:28` start `keycloak` only, where the DAG row's
  acceptance names `up -d --wait` for the whole project. This follows the DAG's shared-runtime rule.
  The `database` service and its healthcheck are unchanged, so it costs no coverage. Plan step 10's
  bare `up -d --wait` still works for the orchestrator.

## Deviations judged

- **Export recipe (stop, `cp` the h2 folder, `run --rm export`, `start`): sound.** I ran it exactly
  as written from a repo-root layout in a scratch copy. I added user `bob` through the admin API,
  stopped the container, copied the h2 folder, ran the export (the relative `-v ./services/api/keycloak`
  resolves against the cwd, not the compose file's folder) and started the container again. The
  exported file listed `alice,bob` and kept `nanite-dev` (standard flow off, direct grants on, the
  audience mapper). Then I loaded that exported file with `--force-recreate`, and `check-token.sh`
  printed ALL PASS, so the export imports cleanly. The plan gave no command, and this fills the gap.
- **Wrong password answers HTTP 400 `invalid_grant`: correct.** RFC 6749 §5.2 sets 400 for
  `invalid_grant`. The DAG only asks that a wrong password be refused. I reproduced it:
  `{"error":"invalid_grant","error_description":"Invalid user credentials"} 400`.
- **`standardFlowEnabled: false` on `nanite-dev`: sound.** The plan calls this a curl-only, dev-only
  client. With this setting the authorization endpoint answers 400 for it, so it has less attack
  surface. It does not block later nodes: `api-v0-auth` needs no Keycloak, and web sign-in (a later
  card) will need its own client anyway.
- The healthcheck comment moved above `test:`. The command is unchanged from the plan.

## Checked and sound

- Scope matches the DAG row: only `services/api/compose.yaml` (keycloak service and comments) and the
  new `services/api/keycloak/nanite-realm.json`. No TS, no dependency changes, nothing that belongs
  to `api-v0-auth`. The image is pinned to `26.8.2` as the plan's Deviations say.
- `timeout 300 pnpm code-check` in the worktree: exit 0, no warnings or errors printed.
- `up -d --wait keycloak`: Healthy in about 21 s, exit 0. `docker inspect` showed `healthy`.
- `check-token.sh`: ALL PASS. The token has `iss` `http://localhost:8180/realms/nanite`, `aud`
  `"nanite-api"` (a string) and a UUID `sub`. The ID token's `aud` is `nanite-dev`, because the mapper
  does not add `nanite-api` to ID tokens, as intended.
- Red tests: I reproduced three in a scratch copy, and each failed as `red-tests.md` records. #1 (no
  mapper) gave `aud=null`. #2 (no profile fields) gave "Account is not fully set up", with 4 FAILED.
  #4 (`KC_HOSTNAME` set to 127.0.0.1) gave the wrong `iss`. All files were restored, confirmed with
  `cmp`.
- Manual steps 1 to 5 and 7 ran as written and matched their Expect lines. Step 6
  (`--force-recreate`, then rerun) was covered by my red and export runs.
- `HANDOFF.md` gives the facts `api-v0-auth` and the orchestrator need: `aud` is a string, the token's
  claims, `sub` is not stable across recreates, and how to start Keycloak and get a token.
- `SUMMARY.md` claims are backed by the logs. The two claims checked only by hand (the restart keeps
  admin changes; the export works) are labelled as such, and I confirmed the export one myself.
- Hygiene: I started only `keycloak`, then stopped and removed it. `nanite-api-database-1` stayed up
  and healthy, I deleted the scratch copies, and the worktree is unchanged apart from this file.
