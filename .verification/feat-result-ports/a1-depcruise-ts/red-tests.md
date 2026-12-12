# Red checks

No unit tests are added by this node. Its behaviour is "dependency-cruiser finds a TypeScript it
supports", checked by `npx depcruise --info`. That check was made to go red once.

## dependency-cruiser gets TypeScript 6.0.3 through `packageExtensions`

- **Bug:** deleted the whole `packageExtensions:` block from `pnpm-workspace.yaml` (backup at
  `$SCRATCH/ws.bak`, lockfile backup at `$SCRATCH/lock.bak`), then `pnpm install`.
- **First attempt did not go red:** a plain `pnpm install` dropped `typescript@6.0.3` from the
  lockfile but left the `typescript` symlink in
  `node_modules/.pnpm/dependency-cruiser@18.9.1/node_modules/`, so `--info` still showed ✔. After
  removing `node_modules` (root, `apps/*`, `packages/*`, `services/*`) and installing again:

  ```
      x typescript             >=2.0.0 <7.0.0||>=7.1.0 <8.0.0 -
      x .ts
      x .tsx
      x .d.ts
  ```

- **Restore:** copied both backups back, removed `node_modules` again, `pnpm install` (exit 0).
  `cmp pnpm-workspace.yaml ws.bak` and `cmp pnpm-lock.yaml lock.bak` both silent ("identical").
  `--info` shows ✔ `typescript@6.0.3`, ✔ `.ts`, ✔ `.tsx` again (`depcruise-info.log`).
