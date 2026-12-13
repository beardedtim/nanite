// Where OpenTelemetry setup goes: the SDK, its exporter and instrumentation.
// `entry.ts` imports this module in its `init` step, when OTEL_ENABLED is true,
// before any app library loads, so instrumentation can wrap those libraries.
// ES module auto-instrumentation must register its module hook
// (`module.register(...)`) here, for the same reason.
//
// Empty for now: adding OpenTelemetry is a follow-up.
export {};
