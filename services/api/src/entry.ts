// The API's process entry (`pnpm dev:api`, `pnpm start`). It imports only the
// lifecycle module statically, so `init` can load telemetry before any app
// library; the app loads afterwards, through `await import(...)`. On shutdown,
// telemetry is flushed last, so the final requests' spans are sent.
// `pnpm check:deps` fails if it imports anything else statically.
import { lifecycle } from "./lifecycle";

// Set when telemetry was loaded.
let shutdownTelemetry: (() => Promise<void>) | undefined;

await lifecycle()
  .init(async () => {
    const { readConfig } = await import("./config");
    if (readConfig(process.env).telemetryEnabled) {
      ({ shutdownTelemetry } = await import("./telemetry"));
    }
  })
  .start(async () => (await import("./main")).start())
  // The server stops first, so no request is left without a connection.
  .onShutdown(async ({ server, database }) => {
    await server.shutdown();
    await database.shutdown();
    await shutdownTelemetry?.();
  });
