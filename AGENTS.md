# General

## Workflow

Before changing anything in this repo, read and follow [`.docs/CODING_WORKFLOW.md`](.docs/CODING_WORKFLOW.md).

Plans run in a Docker sandbox, not in this checkout. Unless `NANITE_SANDBOX` is `1`, run
`implement-plan` and `run-plan` through [`sandbox-plan`](.agents/skills/sandbox-plan/SKILL.md).
Inside the sandbox Docker is available, so `pnpm test:slow` (Postgres through Testcontainers) runs
there: a change is not done until it passes along with `pnpm code-check`.

## Architecture

Before writing or moving any code, read and follow [`.docs/ARCHITECTURE.md`](.docs/ARCHITECTURE.md).
It defines the layers, what each may import, and how context and events flow between them.

## Testing

Before writing or changing any test, read and follow [`.docs/TESTING.md`](.docs/TESTING.md).

## Sign Offs

Ensure that all of your commits have the sign off of

```
By: Agent 47 (<session id>)
```

If you do not have a session ID of your coding session, create one and re-use it throughout your commits
for the same session. Do not include any other sign off.
