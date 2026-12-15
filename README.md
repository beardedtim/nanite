# `nanite`

> A framework for building web applications driven by both Humans and Agents

## What's here

`nanite` is built by coding agents working inside an architecture people design.

- [`ARCHITECTURE.md`](.docs/ARCHITECTURE.md): the layers and what each may import. `pnpm check:deps`
  enforces it.
- [`CODING_WORKFLOW.md`](.docs/CODING_WORKFLOW.md): branches, the checks a change must pass, and
  where its evidence goes (`.verification/<branch>/`).
- [`make-plan`](.agents/skills/make-plan/SKILL.md) writes a plan from an idea;
  [`implement-plan`](.agents/skills/implement-plan/SKILL.md) builds it.
- [`prove-work`](.agents/skills/prove-work/SKILL.md) verifies a change before it is called done.
- [`retro`](.agents/skills/retro/SKILL.md) turns an agent's mistakes into checks that catch them.

`nanite` is built by Tim Roberts, who teaches this way of working at
[ProductWard](https://productward.com).

## Running it locally

You need Node, pnpm, Docker and [Task](https://taskfile.dev). Then:

```sh
task setup   # install dependencies and the test browser
task dev     # Postgres and Keycloak in Docker, then the API (:8787), the Assistant service (:8788) and the web app (:5173)
```

The Assistant echoes your Message until you put a Together AI key in `services/assistant/.env` (see
[`services/assistant/AGENTS.md`](services/assistant/AGENTS.md)).

`task dev:otel` does the same as `task dev`, and also sends the API's traces and metrics to Grafana, at
`http://localhost:3000` (`admin`/`admin`). See [`lgtm/README.md`](lgtm/README.md).

Open `http://localhost:5173` and sign in as `alice`, password `alice` (the dev Keycloak's test user).
`task --list` shows every other command: checks, tests, the database and Keycloak.

## Overview

`nanite` is a way of building web applications that Humans are able to use and gain
value out of and Agents can drive via events.
