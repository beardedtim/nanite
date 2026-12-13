# Manual test steps: the API's traces and metrics in Grafana, through Alloy

## Setup

From the repo root, with Docker running and nothing else on ports 3000, 4317, 4318, 12345, 12347,
8787 or 5173:

```sh
task install
task services:up
```

The scripts below live in this folder; extract it first if only `evidence.tar.xz` is there. Run
them from the repo root.

## Steps

1. `task lgtm:up`, then `task lgtm:status`.
   **Expect:** `lgtm:up` exits 0; `lgtm:status` shows `nanite-lgtm-lgtm-1` and `nanite-lgtm-alloy-1`
   both `(healthy)`. (evidence: `a1-lgtm-up.log`, `a1-lgtm-status.log`)
2. `.verification/feat-lgtm-api-traces/check-stack.sh`
   **Expect:** `port lgtm 3000 -> 0.0.0.0:3000`, `port lgtm 4318 -> :0`, `port lgtm 4317 -> :0`,
   `port alloy 4318 -> 0.0.0.0:4318`, `grafana /api/health -> 200`, `alloy /-/ready -> 200`, the
   five components `otelcol.receiver.otlp.default`, `faro.receiver.default`,
   `otelcol.processor.batch.default`, `otelcol.exporter.otlphttp.lgtm`, `loki.write.lgtm` each
   `healthy`, and `faro CORS preflight -> 204`. (evidence: `a2-a3-stack.log`)
3. In a second terminal, `task dev:otel`. Wait for `Listening on http://localhost:8787`. Back in the
   first, note `S=$(date +%s)`, run `curl -s http://localhost:8787/notes`, wait 15 s, then
   `.verification/feat-lgtm-api-traces/check-telemetry.sh traces nanite-api $S`.
   **Expect:** at least one trace; the newest has a span `'GET'` with scope
   `@opentelemetry/instrumentation-http`, a span `'GET /notes'` with scope `@hono/otel`, and spans
   starting `pg` with scope `@opentelemetry/instrumentation-pg`. (evidence: `a4-traces.log`)
4. Within 90 s of step 3: `.verification/feat-lgtm-api-traces/check-telemetry.sh metrics`.
   **Expect:** `series:` 1 or more, with `__name__` `http_server_request_duration_seconds_count`
   and `service_name` `nanite-api`. (evidence: `a5-metrics.log`)
5. Ctrl-C the `task dev:otel` terminal.
   **Expect:** among its lines, `Stopping: received SIGINT.` and `Stopped.` (pnpm adds
   `ELIFECYCLE Command failed.`, as it does for any Ctrl-C).
6. `.verification/feat-lgtm-api-traces/check-service-name.sh`
   **Expect:** `GET /notes -> 200`, then a trace whose spans all say `service=nanite-api-alt`.
   (evidence: `a14-service-name.log`)
7. `.verification/feat-lgtm-api-traces/check-hung-collector.sh` (the OTLP endpoint accepts
   connections and never answers).
   **Expect:** `exit=0 after` under 4 s, stdout ending `Stopping: received SIGTERM.` and
   `Stopped.`, and `stderr bytes: 0`. (evidence: `a15-hung-collector.log`)
8. `task lgtm:down`, then `.verification/feat-lgtm-api-traces/check-alloy-down.sh`. To do it by hand
   instead: `cd services/api && OTEL_ENABLED=true ./node_modules/.bin/tsx src/entry.ts 2>stderr.txt; echo "exit=$?"`,
   `curl -s http://localhost:8787/notes` from another terminal, Ctrl-C, `cat stderr.txt`, `rm stderr.txt`.
   **Expect:** `GET /notes -> 200`, `Stopping: received SIGINT.`, `Stopped.`, `exit=0`,
   `stopped after` under 10 s, `stderr.txt bytes: 0`. (evidence: `a6-alloy-down.log`)
9. `task lgtm:up`, then `.verification/feat-lgtm-api-traces/check-telemetry-off.sh` (runs `task dev`
   with telemetry off, requests `/notes`, waits 30 s). Do not run the slow tests meanwhile.
   **Expect:** `traces for service.name=nanite-api since …: 0`; the API's lines are only
   `No migration applied.` and `Listening on http://localhost:8787`; `api stderr lines: 0`.
   (evidence: `a7-telemetry-off.log`)
10. `task lgtm:down`, then `pnpm test:slow`, and `git diff main -- services/api/test/entry.test.ts`.
    **Expect:** every test passes, including `with OTEL_ENABLED=true loads telemetry and still
    serves` and `test/span-names.test.ts`; the diff is empty. (evidence: `a8-test-slow.log`)
11. `.verification/feat-lgtm-api-traces/red-span-names.sh`
    **Expect:** both span-name tests fail with `"name": "GET /*"`, then `restored: byte-identical`.
    (evidence: `a9-red.log`)
12. `pnpm fmt`, then `git status --short`, then `pnpm code-check`.
    **Expect:** `pnpm fmt` changes nothing; `pnpm code-check` exits 0 with no warnings or
    configuration hints. (evidence: `a11-code-check.log`)
13. `task --list | grep -E "lgtm:|dev:otel"`, and `task lgtm:logs -- alloy` (Ctrl-C to leave it).
    **Expect:** `dev:otel`, `lgtm:down`, `lgtm:logs`, `lgtm:status`, `lgtm:up`, each with a
    description; the second follows Alloy's log lines. (evidence: `a12-tasks.log`)

## Not covered

- Grafana's Explore UI by eye: the steps query the same Tempo and Prometheus datasources through
  Grafana's API instead.
- The 3 s cap in `shutdownTelemetry` on its own: the exporters' 2 s timeout ends every flush first,
  even against a collector that never answers (step 7).
- The Faro receiver beyond its CORS preflight: nothing sends to it until ticket 5.
