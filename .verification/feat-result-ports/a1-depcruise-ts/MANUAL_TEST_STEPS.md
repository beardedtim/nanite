# Manual test steps: dependency-cruiser with its own TypeScript

Run every command from the worktree root.

## Setup

```sh
pnpm install --frozen-lockfile
```

**Expect:** exit 0. The lockfile matches `package.json` and `pnpm-workspace.yaml`.

## Steps

1. `npx depcruise --info`
   **Expect:** the first line is `dependency-cruiser@18.9.1`. The transpiler table has a row
   `✔ typescript  >=2.0.0 <7.0.0||>=7.1.0 <8.0.0  typescript@6.0.3`, and the extension list shows
   `✔ .ts` and `✔ .tsx`. Exit 0. (log: `depcruise-info.log`)
2. `pnpm --filter @nanite/use-cases exec tsc --version`
   **Expect:** `Version 7.0.2`. The repo's own TypeScript is unchanged. (log: `tsc-version.log`)
3. `grep -n -A8 '^packageExtensions:' pnpm-workspace.yaml`
   **Expect:** a `packageExtensions` block giving `dependency-cruiser` the dependency
   `typescript: 6.0.3`, under a comment that says why and when to drop it.
4. `grep -n 'dependency-cruiser' pnpm-workspace.yaml package.json`
   **Expect:** the catalog has `dependency-cruiser: 18.9.1` under "# Tooling" with the comment
   `# Checks imports between packages: .dependency-cruiser.mjs`; root `devDependencies` has
   `"dependency-cruiser": "catalog:"`. No `@swc/core` anywhere:
   `grep -c 'swc/core' pnpm-workspace.yaml package.json pnpm-lock.yaml` prints `0` for each file.
5. `grep -n -A2 'One exception' .docs/ARCHITECTURE.md`
   **Expect:** under "Third-party packages", a bullet saying a version a tool needs only for itself
   may be pinned in `packageExtensions` in `pnpm-workspace.yaml`, with a comment saying why, and
   naming dependency-cruiser's TypeScript 6.0.3.
6. `pnpm code-check; echo exit=$?`
   **Expect:** `exit=0`, no warnings. (log: `code-check.log`)

## Not covered

- dependency-cruiser is installed but not run on the repo yet: no config, no `check:deps` script.
  That is node A2.
- Step 1 with the `packageExtensions` block removed (shows `x typescript` and `x .ts`) needs a
  clean `node_modules` to show; see `red-tests.md`.
