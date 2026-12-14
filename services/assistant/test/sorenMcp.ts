// A fake of Soren's MCP server, written from Soren's MCP contract (to live in
// `.docs/SOREN_MCP_CONTRACT.md`) and built with the MCP SDK's own server: its
// four tools, their input schemas, its `instructions`, and its answers to the
// contract's examples. It is the only place nanite's tests learn Soren's MCP
// shape, with its corpus in `sorenMcpCorpus.ts` and its answers in
// `sorenMcpAnswers.ts`. It listens on a real port (`startFakeSoren`), as Soren does, over
// stateless Streamable HTTP at `POST /mcp`, answering with plain JSON.
import {
  createServer,
  type IncomingMessage,
  type Server as HttpServer,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  type CallToolResult,
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { fakeSorenAnswer } from "./sorenMcpAnswers";
import {
  extraTool,
  fakeSorenInstructions,
  fakeSorenTools,
} from "./sorenMcpCorpus";

const unavailable = 503;
const notFound = 404;
const notAllowed = 405;
const failed = 500;

interface State {
  readonly options: FakeSorenOptions;
  readonly calls: FakeSorenCall[];
  toolLists: number;
  requests: number;
  down: boolean;
  hanging: boolean;
  answer: AnswerHook | undefined;
}

/** The fake as an MCP server (the SDK's), for one stateless request. */
function fakeSorenServer(state: State): Server {
  const { instructions = fakeSorenInstructions } = state.options;
  const server = new Server(
    { name: "soren", version: "0.0.0-fake" },
    {
      capabilities: { tools: {} },
      ...(instructions === null ? {} : { instructions }),
    },
  );
  server.setRequestHandler(ListToolsRequestSchema, () => {
    state.toolLists += 1;
    if (state.options.noContractTools === true) {
      return { tools: [extraTool] };
    }
    return {
      tools:
        state.options.extraTool === true
          ? [...fakeSorenTools, extraTool]
          : fakeSorenTools,
    };
  });
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const call = {
      name: request.params.name,
      arguments: request.params.arguments ?? {},
    };
    state.calls.push(call);
    const answered = await state.answer?.(call);
    return (answered ??
      fakeSorenAnswer(call.name, call.arguments)) as CallToolResult;
  });
  return server;
}

async function handle(
  state: State,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  state.requests += 1;
  if (state.hanging) {
    // Accepts and never answers, as a Soren that hangs; `stop()` drops it.
    return;
  }
  if (state.down) {
    response.writeHead(unavailable).end();
    return;
  }
  if (new URL(request.url ?? "/", "http://soren").pathname !== "/mcp") {
    response.writeHead(notFound).end();
    return;
  }
  if (request.method !== "POST") {
    // Stateless: there is no session to stream to or close.
    response.writeHead(notAllowed).end();
    return;
  }
  const server = fakeSorenServer(state);
  // No session ID generator: stateless, as Soren is.
  const transport = new StreamableHTTPServerTransport({
    enableJsonResponse: true,
  });
  response.on("close", () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(request, response);
}

function listening(server: HttpServer, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      resolve((server.address() as AddressInfo).port);
    });
  });
}

/** One tool call the fake received. */
export interface FakeSorenCall {
  readonly name: string;
  readonly arguments: Readonly<Record<string, unknown>>;
}

/**
 * Answers a call in place of the fake: a result (which may be malformed), a
 * promise of one (which may never settle), or undefined for the fake's own
 * answer.
 */
export type AnswerHook = (
  call: FakeSorenCall,
) =>
  | CallToolResult
  | Promise<CallToolResult>
  | Record<string, unknown>
  | undefined;

export interface FakeSorenOptions {
  /** The port to listen on, on 127.0.0.1; 0 (the default) lets the system pick one. */
  readonly port?: number;
  /** Soren's `instructions`; `fakeSorenInstructions` unless set. `null` sends none. */
  readonly instructions?: string | null;
  /** Lists a fifth tool the contract does not name. */
  readonly extraTool?: boolean;
  /** Lists only that fifth tool, none of the contract's. */
  readonly noContractTools?: boolean;
  /** Answers some calls in place of the fake. */
  readonly answer?: AnswerHook;
}

/** A fake Soren MCP server, listening. */
export interface FakeSoren {
  /** Its MCP endpoint, `http://127.0.0.1:<port>/mcp`: what `SOREN_MCP_URL` names. */
  readonly url: string;
  /** Every tool call it received, in order. */
  readonly calls: readonly FakeSorenCall[];
  /** How many times its tools were listed. */
  readonly toolLists: () => number;
  /** While down, it answers every request 503, as a Soren that is up but failing. */
  readonly setDown: (down: boolean) => void;
  /** While hanging, it accepts every request and never answers. */
  readonly setHanging: (hanging: boolean) => void;
  /** How many HTTP requests it received. */
  readonly requests: () => number;
  /** Answers some calls in place of the fake from now on; undefined for the fake's own. */
  readonly setAnswer: (hook: AnswerHook | undefined) => void;
  /** Stops listening and drops every open connection; once stopped, does nothing. */
  readonly stop: () => Promise<void>;
}

/** Starts a fake Soren MCP server on 127.0.0.1. Stop it with `stop()`. */
export async function startFakeSoren(
  options: FakeSorenOptions = {},
): Promise<FakeSoren> {
  const state: State = {
    options,
    calls: [],
    toolLists: 0,
    requests: 0,
    down: false,
    hanging: false,
    answer: options.answer,
  };
  const http = createServer((request, response) => {
    handle(state, request, response).catch(() => {
      if (!response.headersSent) {
        response.writeHead(failed).end();
      }
    });
  });
  const port = await listening(http, options.port ?? 0);
  return {
    url: `http://127.0.0.1:${port}/mcp`,
    calls: state.calls,
    toolLists: () => state.toolLists,
    setDown: (down) => {
      state.down = down;
    },
    setHanging: (hanging) => {
      state.hanging = hanging;
    },
    requests: () => state.requests,
    setAnswer: (hook) => {
      state.answer = hook;
    },
    stop: () =>
      new Promise((resolve, reject) => {
        if (!http.listening) {
          resolve();
          return;
        }
        http.closeAllConnections();
        http.close((error) => {
          if (error === undefined) {
            resolve();
          } else {
            reject(error);
          }
        });
      }),
  };
}
