// `task assistant:soren-check`: checks the Soren MCP server at SOREN_MCP_URL
// (from the environment, or else `services/assistant/.env`), or at `--url
// <url>`, against the contract nanite reads. Exits 0 when Soren matches it,
// 1 when a step fails (naming it), and 2 when there is no URL to check.
import { join } from "node:path";
import { parseArgs } from "node:util";
import { readConfig, withEnvFile } from "./config";
import { checkSoren } from "./library/sorenCheck";

const envFile = join(import.meta.dirname, "..", ".env");

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: { url: { type: "string" } },
});
const url =
  values.url ?? readConfig(await withEnvFile(envFile, process.env)).sorenMcpUrl;
if (url === undefined) {
  say(
    "No Soren to check: set SOREN_MCP_URL (here or in services/assistant/.env), or pass --url <url>.",
  );
  process.exit(2);
}
const failed = await checkSoren({ url, say });
process.exit(failed.length === 0 ? 0 : 1);
