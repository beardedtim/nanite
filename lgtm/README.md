# Telemetry stack: Grafana LGTM behind Alloy

For development, demos and testing only; never in production.

Two containers (`lgtm/compose.yaml`):

- **`lgtm`**: Grafana's all-in-one `grafana/otel-lgtm` image, with Grafana, Tempo (traces),
  Prometheus (metrics) and Loki (logs). Only Grafana is published.
- **`alloy`**: Grafana Alloy, the only thing that receives telemetry. It forwards everything to
  `lgtm` ([ADR 0007](../.docs/adr/0007-all-telemetry-goes-through-alloy.md)). Its config,
  `alloy/config.alloy`, is the one place that knows where telemetry ends up.

| Port  | What                                       |
| ----- | ------------------------------------------ |
| 3000  | Grafana (`admin`/`admin`)                  |
| 4317  | Alloy: OTLP gRPC                           |
| 4318  | Alloy: OTLP HTTP (where the API sends)     |
| 12347 | Alloy: Faro receiver (used from ticket 5)  |
| 12345 | Alloy's UI, with its components and health |

## Use it

```sh
task lgtm:up    # start both, and wait until they are healthy (the first start pulls the images)
task dev:otel   # `task dev`, with the API's telemetry on
```

Then open Grafana at `http://localhost:3000` (`admin`/`admin`) and go to **Explore**:

- **Tempo** for traces: search for `service.name = nanite-api`. A request's trace holds the HTTP
  server span, a span named by route (`GET /notes`) and the `pg` spans.
- **Prometheus** for metrics, such as
  `http_server_request_duration_seconds_count{service_name="nanite-api"}`. The SDK sends them once a
  minute. Each request is counted twice, by the HTTP instrumentation and by `@hono/otel`; only the
  second has an `http_route` label, so add `http_route!=""` to count each request once.
- **Loki** for logs: empty for now. The API's logs come with ticket 2, the browser's with ticket 5.

`task lgtm:status` shows both and their health, `task lgtm:logs -- alloy` (or `-- lgtm`) follows
one's logs, and `task lgtm:down` stops both, keeping the stored data in the `lgtm` volume.

The API sends telemetry only when `OTEL_ENABLED=true`, which `task dev:otel` sets. `task dev` and
`pnpm dev:api` send nothing. The slow tests (`pnpm test:slow`) run the API once with telemetry on,
so with Alloy up, a few `nanite-api` traces from them show up too; that is harmless.

## When a port is taken

Change the host side of its mapping in `compose.yaml` (`"13000:3000"`), then tell the senders:

- the API: `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:<port>` for a new OTLP HTTP port;
- from ticket 5, the web app's Faro URL, for a new Faro port. The Faro receiver accepts CORS only
  from `http://localhost:5173`.
