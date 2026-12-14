// Runs the fake Soren MCP server (`sorenMcp.ts`) on its own, for trying the
// Assistant's library by hand: `pnpm --filter @nanite/service-assistant
// fake-soren --port <port>` (default 8001), then start the service with
// `SOREN_MCP_URL` set to the URL it prints. Ctrl-C stops it.
import { parseArgs } from "node:util";
import { startFakeSoren } from "./sorenMcp";

const defaultPort = 8001;

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: { port: { type: "string" } },
});
const soren = await startFakeSoren({
  port: values.port === undefined ? defaultPort : Number(values.port),
});
process.stdout.write(`Fake Soren MCP server: ${soren.url}\n`);

const stop = (): void => {
  soren.stop().then(
    () => process.exit(0),
    () => process.exit(1),
  );
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
