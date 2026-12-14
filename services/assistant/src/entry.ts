// The Assistant service's process entry (`pnpm dev:assistant`, `pnpm start`).
// `--dotenv <path>` reads that file instead of `services/assistant/.env`;
// the tests use it so they never read the real one, which may hold a key.
import { parseArgs } from "node:util";
import { lifecycle } from "./lifecycle";
import { type StartOptions, start } from "./main";

function startOptions(): StartOptions {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: { dotenv: { type: "string" } },
  });
  const envFile = values.dotenv;
  return envFile === undefined ? {} : { envFile };
}

await lifecycle()
  .start(() => start(startOptions()))
  // The server stops first, so no request is left without a connection.
  .onShutdown(async ({ server, database }) => {
    await server.shutdown();
    await database.shutdown();
  });
