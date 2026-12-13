# syntax=docker/dockerfile:1.7
#
# Overlay for the nanite-dev kit (see nanite-dev.yaml). Everything lands at the
# absolute path it was built at, under /opt, so it works on whatever base the
# agent workload composes it onto.
ARG BASE_IMAGE=debian:trixie-slim
FROM ${BASE_IMAGE} AS build
USER root
ARG NODE_VERSION
ARG PNPM_VERSION
ARG PLAYWRIGHT_VERSION
RUN test -n "$NODE_VERSION" && test -n "$PNPM_VERSION" && test -n "$PLAYWRIGHT_VERSION"

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

# pnpm's standalone install, then Node installed and managed by pnpm, all under
# PNPM_HOME=/opt/pnpm. Its global bin dir is PNPM_HOME itself.
ENV PNPM_HOME=/opt/pnpm
ENV PATH=/opt/pnpm:$PATH
RUN curl -fsSL https://get.pnpm.io/install.sh \
      | env PNPM_VERSION="$PNPM_VERSION" SHELL=/bin/sh ENV=/dev/null sh - \
 && pnpm env use --global "$NODE_VERSION" \
 && node --version && pnpm --version

# The Playwright CLI (for the create-time `install-deps` hook) and the Chromium
# build that matches the repo's Playwright. `--with-deps` only so the download
# passes Playwright's host check here; those apt packages die with this stage.
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
RUN pnpm add --global "playwright@${PLAYWRIGHT_VERSION}" \
 && playwright install --with-deps chromium \
 && rm -rf /var/lib/apt/lists/* "$(pnpm store path)"

RUN <<'EOF'
set -eux
mkdir -p /out/opt /out/usr/local/bin /out/etc/profile.d
cp -a /opt/pnpm /out/opt/pnpm
cp -a /opt/ms-playwright /out/opt/ms-playwright
# The agent (uid 1000) runs pnpm and may fetch another browser build.
chown -R 1000:1000 /out/opt/pnpm /out/opt/ms-playwright
# On PATH even for non-login shells. Wrappers, not symlinks: pnpm's launcher
# finds its runtime relative to its own path.
for b in pnpm pnpx node npm npx playwright; do
  test -e "/opt/pnpm/$b" || continue
  printf '#!/bin/sh\nexec /opt/pnpm/%s "$@"\n' "$b" > "/out/usr/local/bin/$b"
  chmod 755 "/out/usr/local/bin/$b"
done
EOF

COPY <<'EOF' /out/etc/profile.d/nanite-dev.sh
export PNPM_HOME=/opt/pnpm
export PATH="$PNPM_HOME:$PATH"
export PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
EOF

FROM scratch
COPY --from=build /out /
# The agent runs as uid 1000, which owns the files above. Root is only for the
# build stage, which a base with a non-root default user needs for apt.
USER 1000:1000
