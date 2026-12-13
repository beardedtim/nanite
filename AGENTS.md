# General

## Workflow

Before changing anything in this repo, read and follow [`.docs/CODING_WORKFLOW.md`](.docs/CODING_WORKFLOW.md).

## Commands

Every command you are expected to run is a task in [`taskfile.yaml`](taskfile.yaml): `task --list`
shows them, with what each does. `task dev` starts the whole stack, and `task check` is the bar a
change must pass. The tasks call the pnpm scripts, so `pnpm code-check` and `task check` are the same
check. When you add a command people or agents run, add a task for it.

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
