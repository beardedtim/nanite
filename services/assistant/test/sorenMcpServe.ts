// Runs the fake Soren MCP server (`sorenMcp.ts`) on its own, for trying the
// Assistant's library by hand: `pnpm --filter @nanite/service-assistant
// fake-soren --port <port>` (default 8001), then start the service with
// `SOREN_MCP_URL` set to the URL it prints. Ctrl-C stops it.
//
// `--drop <tool>.<field>` leaves that field out of every answer of that tool,
// as a Soren that broke the contract would, for `task assistant:soren-check`
// to catch: `--drop search_passages.total`.
import { parseArgs } from "node:util";
import { type AnswerHook, startFakeSoren } from "./sorenMcp";
import { answer, fakeSorenAnswer } from "./sorenMcpAnswers";

const defaultPort = 8001;

/** Answers `tool` as the fake does, without `field`. */
function dropping(drop: string): AnswerHook {
  const [tool, field] = drop.split(".");
  return (call) => {
    if (call.name !== tool || field === undefined) {
      // The fake's own answer.
      return;
    }
    const own = fakeSorenAnswer(call.name, call.arguments);
    const { [field]: _dropped, ...kept } = own.structuredContent ?? {};
    return own.isError === true ? own : answer(kept);
  };
}

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: { port: { type: "string" }, drop: { type: "string" } },
});
const soren = await startFakeSoren({
  port: values.port === undefined ? defaultPort : Number(values.port),
  ...(values.drop === undefined ? {} : { answer: dropping(values.drop) }),
});
process.stdout.write(
  `Fake Soren MCP server: ${soren.url}${values.drop === undefined ? "" : ` (without ${values.drop})`}\n`,
);

const stop = (): void => {
  soren.stop().then(
    () => process.exit(0),
    () => process.exit(1),
  );
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
