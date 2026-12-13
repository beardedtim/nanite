# Manual test steps: pnpm supply-chain settings and sandbox overlay user

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/harden-pnpm-and-sandbox-user/evidence.tar.xz -C .verification/harden-pnpm-and-sandbox-user`.

1. Semgrep reports nothing on the two files:

   ```sh
   semgrep --metrics=off --config r/package_managers.pnpm \
     --config r/dockerfile.security.last-user-is-root.last-user-is-root \
     pnpm-workspace.yaml scripts/sandbox/nanite-dev/nanite-dev.dockerfile
   ```

   Expect `0 findings` (before this change: 3).

2. pnpm reads the settings: `pnpm config get trust-policy` prints `no-downgrade`, and
   `pnpm config get block-exotic-subdeps` prints `true`.

3. Every dependency still resolves under them. In a scratch copy holding only the workspace's
   `package.json` files and `pnpm-workspace.yaml` (no lockfile), run
   `pnpm install --lockfile-only --config.minimum-release-age=0`. Expect it to finish. The age
   override is there because `postgres@4.3.0` in the catalog is under 7 days old today, which is
   unrelated to this change.

4. The overlay builds and runs as the agent's user:

   ```sh
   docker build -f scripts/sandbox/nanite-dev/nanite-dev.dockerfile \
     --build-arg NODE_VERSION=24 --build-arg PNPM_VERSION=10.28.0 \
     --build-arg PLAYWRIGHT_VERSION=1.65.2 -t nanite-dev-overlay:check scripts/sandbox/nanite-dev
   docker image inspect nanite-dev-overlay:check --format '{{.Config.User}}'
   ```

   Expect `1000:1000`.

5. `task sandbox -- <plan-path>` still starts a sandbox and `pnpm --version` works inside it.
   (Not run for this change.)
