// OpenTelemetry for the API: traces and metrics over OTLP/HTTP to Alloy
// (ADR 0007, lgtm/README.md). `entry.ts` imports this module in its `init`
// step, only when OTEL_ENABLED is true, and before any app library loads:
// instrumentation can only wrap a library (`pg`, `node:http`) that loads after
// it, and ES modules only through the module hook registered first, below.
//
// The exporters set no URL, so the SDK's default (http://localhost:4318, where
// Alloy listens) and the standard OTEL_EXPORTER_OTLP_* variables apply. With
// Alloy down, exports fail silently: OpenTelemetry's `diag` logger stays unset
// unless OTEL_LOG_LEVEL is set.
import { register } from "node:module";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { NodeSDK } from "@opentelemetry/sdk-node";

// Each export gives up after this, so a flush to an unreachable Alloy is short.
const exportTimeoutMs = 2000;
// `shutdownTelemetry` resolves by then, well inside the lifecycle's 10 s.
const shutdownTimeoutMs = 3000;

register("@opentelemetry/instrumentation/hook.mjs", import.meta.url);

const sdk = new NodeSDK({
  // Only as a default: when OTEL_SERVICE_NAME is set, the SDK reads it instead.
  ...(process.env.OTEL_SERVICE_NAME === undefined
    ? { serviceName: "nanite-api" }
    : {}),
  instrumentations: [getNodeAutoInstrumentations()],
  traceExporter: new OTLPTraceExporter({ timeoutMillis: exportTimeoutMs }),
  metricReaders: [
    new PeriodicExportingMetricReader({
      exporter: new OTLPMetricExporter({ timeoutMillis: exportTimeoutMs }),
    }),
  ],
  // No logs pipeline yet: without this, the SDK sets up an OTLP one from its
  // defaults.
  logRecordProcessors: [],
});
sdk.start();

/**
 * Flushes and stops the SDK. Resolves within 3 s, even when Alloy is
 * unreachable, and never rejects: losing the last telemetry must not fail a
 * shutdown.
 */
export async function shutdownTelemetry(): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timedOut = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, shutdownTimeoutMs);
  });
  const stopped = sdk.shutdown().catch(() => {
    // Nothing to do: the unsent telemetry is lost either way.
  });
  await Promise.race([stopped, timedOut]);
  clearTimeout(timer);
}
