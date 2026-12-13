# All telemetry goes through Alloy

nanite sent no telemetry. Now the API sends its request traces and metrics over OTLP, and the browser will send its logs and traces through Grafana Faro (ticket 5). Every signal, from every sender, goes to one place: **Grafana Alloy**, a collector that runs in the dev stack in `lgtm/`. Alloy batches what it receives and forwards it to the backend. Only `lgtm/alloy/config.alloy` knows where that backend is.

The backend is Grafana's all-in-one `grafana/otel-lgtm` image, for development, demos and testing only: Grafana, with Tempo for traces, Prometheus for metrics and Loki for logs, behind the image's own OpenTelemetry collector. Alloy sends OTLP traces, metrics and logs to that collector over OTLP/HTTP, and Faro's logs straight to the bundled Loki. Of the image's ports, only Grafana's (3000) is published; Alloy publishes OTLP (4317 gRPC, 4318 HTTP), the Faro receiver (12347) and its own UI (12345). These are each tool's default ports, so the API's SDK, Faro and Grafana need no settings.

The API's telemetry is off unless `OTEL_ENABLED` is true. `task dev:otel` starts the stack and runs the dev stack with it on; `task dev` and every automated test run without it, and no test needs Alloy.

## Considered Options

- **The API sending straight to the LGTM image's collector.** We rejected it: every sender, the API and the browser, would know where the backend is, so moving it would change each of them. With Alloy in front, it changes one file.
- **Separate Loki, Tempo, Prometheus and Grafana containers.** We rejected it for a dev-only stack: about five config files to keep in step, for nothing a developer would see. The all-in-one image needs none.

## Consequences

- When the backend moves (a hosted Grafana, separate containers), only `lgtm/alloy/config.alloy` changes. The API and the web app keep sending to Alloy.
- Alloy must be up for telemetry to arrive. With it down, the API runs as usual: its exports fail silently, and its shutdown flush is capped at 3 s.
- The LGTM image's own collector is only Alloy's backend. Nothing else sends to it, and its OTLP ports are not published.
- Telemetry is off unless asked for (`OTEL_ENABLED`), so a developer who never starts the stack sees no change.
- Faro's logs go from Alloy straight to the bundled Loki, not through the OTLP pipeline. Alloy's config holds the Faro receiver from the start, so the browser's tickets change no Alloy config.
