# `nanite`

> A framework for building web applications driven by both Humans and Agents

## What this repo shows

`nanite` is an app built with coding agents. People design the architecture and the agents work
inside it. A change made with `prove-work` carries its own evidence, and a person checks that
evidence instead of reading the diff.

- **The evidence** lives in [`.verification/`](.verification/), one folder per branch. Start with
  [`feat-chat`](.verification/feat-chat/), the Chat screen: [manual test
  steps](.verification/feat-chat/MANUAL_TEST_STEPS.md) with screenshots and a video of the whole
  flow (`flow.webm`). The rest is packed in `evidence.tar.xz` beside them: a folder per plan step
  holding the agent's summary, the reviews, and `red-tests.md`, which shows each new test failing
  against a deliberately broken version. Extract it with
  `tar -xJf .verification/feat-chat/evidence.tar.xz -C .verification/feat-chat`.
- **The architecture** is in [`ARCHITECTURE.md`](.docs/ARCHITECTURE.md): the layers and what each
  may import. dependency-cruiser enforces the imports between layers, so a change that crosses a
  layer boundary fails `pnpm check:deps`.
- **[`make-plan`](.agents/skills/make-plan/SKILL.md)** turns an idea into a written plan, and
  **[`implement-plan`](.agents/skills/implement-plan/SKILL.md)** builds it: acceptance criteria
  first, then the work, reviewed and verified by hand piece by piece, ending in a plain-English
  report.
- **[`prove-work`](.agents/skills/prove-work/SKILL.md)** is what an agent runs before it calls a
  change done: run the checks, watch each new test go red, record what changed on screen, and back
  every claim with output.
- **[`retro`](.agents/skills/retro/SKILL.md)** looks at where an agent went wrong in a session and
  proposes a check that would have caught it (a lint rule, a hook, a test) rather than a written
  reminder.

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
