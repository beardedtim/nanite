// The library: Soren's MCP server, reached at `SOREN_MCP_URL` with the MCP
// SDK's client over Streamable HTTP. Its tools and `instructions` are read at
// most every 5 minutes and shared by every Reply; each tool call opens its own
// session, as Soren keeps no state between calls.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Log } from "../loop";
import {
  type SorenToolName,
  sorenToolNames,
  sorenToolSchema,
} from "./sorenWire";

/** How long the tools and `instructions` read from Soren are used before they are read again: 5 minutes. */
const freshMs = 300_000;

/** How long after a failed read Soren is asked again: 30 seconds. */
const retryMs = 30_000;

/**
 * The longest a Reply waits for the first good read, unless the dependencies
 * say otherwise: 2 seconds, as the API's Manifest waits for Soren's sources.
 */
const defaultFirstReadWaitMs = 2000;

/** How long a read or a tool call has, unless the dependencies say otherwise: 10 seconds. */
const defaultTimeLimitMs = 10_000;

/** Who nanite says it is when it opens a session. */
const clientInfo = { name: "nanite-assistant", version: "0.0.0" };

/** How one tool call ended. Never a rejection. */
type CallOutcome =
  | { readonly kind: "answered"; readonly result: SorenResult }
  /** No session could be opened: Soren is down or not there. */
  | { readonly kind: "unreachable" }
  /** The time limit passed first. */
  | { readonly kind: "timedOut" }
  /** The Reply's signal aborted first. */
  | { readonly kind: "aborted" }
  /** Soren answered something that is not an MCP tool result. */
  | { readonly kind: "unreadable" };

interface Read {
  readonly tools: readonly SorenTool[];
  readonly instructions: string | undefined;
}

/** A client with a session open at `url`; rejects when none could be opened. */
async function connected(url: URL, signal: AbortSignal): Promise<Client> {
  const client = new Client(clientInfo);
  try {
    await client.connect(new StreamableHTTPClientTransport(url), { signal });
  } catch (cause) {
    await client.close();
    throw cause;
  }
  return client;
}

/** Every tool Soren lists, page by page. */
async function listedTools(
  client: Client,
  signal: AbortSignal,
  cursor?: string,
): Promise<unknown[]> {
  const page = await client.listTools(cursor === undefined ? {} : { cursor }, {
    signal,
  });
  return page.nextCursor === undefined
    ? page.tools
    : [...page.tools, ...(await listedTools(client, signal, page.nextCursor))];
}

/** The contract's tools among `listed`, the first of each name; any other is dropped. */
function contractTools(listed: readonly unknown[]): SorenTool[] {
  const offered = new Map<SorenToolName, SorenTool>();
  for (const each of listed) {
    const tool = sorenToolSchema.safeParse(each);
    const name = sorenToolNames.find((known) => known === tool.data?.name);
    if (tool.success && name !== undefined && !offered.has(name)) {
      offered.set(name, {
        name,
        description: tool.data.description ?? "",
        inputSchema: tool.data.inputSchema,
      });
    }
  }
  return [...offered.values()];
}

/** Soren's tools and `instructions`; rejects when it cannot be read or lists none of the contract's tools. */
async function readSoren(url: URL, timeLimitMs: number): Promise<Read> {
  const signal = AbortSignal.timeout(timeLimitMs);
  const client = await connected(url, signal);
  try {
    const tools = contractTools(await listedTools(client, signal));
    if (tools.length === 0) {
      throw new Error("Soren lists none of the contract's tools");
    }
    return { tools, instructions: client.getInstructions() };
  } finally {
    await client.close();
  }
}

/** Resolves once `promise` settles, `ms` pass, or `signal` aborts, whichever is first. Leaves no timer or listener behind. */
function settledWithin(
  promise: Promise<void>,
  ms: number,
  signal: AbortSignal,
): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const done = (): void => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
    promise.then(done, done);
  });
}

function asResult(answer: Record<string, unknown>): SorenResult {
  return {
    isError: answer.isError === true,
    structuredContent: answer.structuredContent,
    content: Array.isArray(answer.content) ? answer.content : [],
  };
}

/** Calls Soren's tools at `url`, each call in a session of its own. */
function callerAt(url: URL, timeLimitMs: number, log: Log): CallSoren {
  return async (name, args, replySignal) => {
    const limit = AbortSignal.timeout(timeLimitMs);
    const signal = AbortSignal.any([replySignal, limit]);
    const ended = (): CallOutcome | undefined => {
      if (replySignal.aborted) {
        return { kind: "aborted" };
      }
      return limit.aborted ? { kind: "timedOut" } : undefined;
    };
    let client: Client;
    try {
      client = await connected(url, signal);
    } catch (cause) {
      log(`Soren's ${name} could not be reached`, cause);
      return ended() ?? { kind: "unreachable" };
    }
    try {
      const answer = await client.callTool(
        { name, arguments: { ...args } },
        undefined,
        { signal },
      );
      return { kind: "answered", result: asResult(answer) };
    } catch (cause) {
      log(`Soren's ${name} failed`, cause);
      return ended() ?? { kind: "unreadable" };
    } finally {
      await client.close();
    }
  };
}

/** A tool Soren offers, as the Model is offered it: Soren's own words and schema. */
export interface SorenTool {
  readonly name: SorenToolName;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
}

/** Soren's answer to a tool call: the fields of an MCP tool result nanite reads. */
export interface SorenResult {
  readonly isError: boolean;
  readonly structuredContent: unknown;
  readonly content: readonly unknown[];
}

/** Runs one call of a Soren tool, with `args` as the Model wrote them. */
export type CallSoren = (
  name: SorenToolName,
  args: Readonly<Record<string, unknown>>,
  signal: AbortSignal,
) => Promise<CallOutcome>;

/** The library as one Reply finds it. */
export type LibraryNow =
  | {
      readonly kind: "ready";
      /** The contract's tools that Soren lists, in Soren's order. */
      readonly tools: readonly SorenTool[];
      /** Soren's description of the corpus, for the Model; undefined when Soren sent none. */
      readonly instructions: string | undefined;
      readonly call: CallSoren;
    }
  /** Soren has not been read once yet. */
  | { readonly kind: "unreachable" };

/** The library a Reply uses. */
export interface Library {
  /**
   * The library for a Reply. With a good read in hand it answers at once,
   * refreshing it in the background when due. With none yet, it waits for
   * the shared read for at most 2 seconds, or until `signal` aborts. Never
   * rejects.
   */
  readonly now: (signal: AbortSignal) => Promise<LibraryNow>;
}

export interface LibraryDependencies {
  /** Soren's MCP endpoint, such as `http://localhost:8000/mcp`. */
  readonly url: string;
  readonly log: Log;
  /** How long a read or one tool call has; 10 seconds unless a test shortens it. */
  readonly timeLimitMs?: number;
  /** How long a Reply waits for the first good read; 2 seconds unless a test shortens it. */
  readonly firstReadWaitMs?: number;
  /** The time now, in milliseconds; `Date.now` unless a test sets the clock. */
  readonly now?: () => number;
}

/**
 * The library at `url`. Replies at once share one read of the tools and
 * `instructions`, which runs in the background to its end (or the time
 * limit) whoever waits for it. A good read replaces the last; a failed one
 * keeps it, and Soren is asked again 30 seconds later at the soonest.
 */
export function sorenLibrary(dependencies: LibraryDependencies): Library {
  const url = new URL(dependencies.url);
  const timeLimitMs = dependencies.timeLimitMs ?? defaultTimeLimitMs;
  const firstReadWaitMs =
    dependencies.firstReadWaitMs ?? defaultFirstReadWaitMs;
  const now = dependencies.now ?? Date.now;
  const call = callerAt(url, timeLimitMs, dependencies.log);
  let last: Read | undefined;
  let readAt = Number.NEGATIVE_INFINITY;
  let triedAt = Number.NEGATIVE_INFINITY;
  let reading: Promise<void> | undefined;

  function due(): boolean {
    const time = now();
    return time - readAt >= freshMs && time - triedAt >= retryMs;
  }

  return {
    now: async (signal) => {
      if (reading === undefined && due()) {
        triedAt = now();
        reading = readSoren(url, timeLimitMs)
          .then((read) => {
            last = read;
            readAt = now();
          })
          .catch((cause: unknown) => {
            dependencies.log("The library could not be read", cause);
          })
          .finally(() => {
            reading = undefined;
          });
      }
      if (last === undefined && reading !== undefined) {
        await settledWithin(reading, firstReadWaitMs, signal);
      }
      return last === undefined
        ? { kind: "unreachable" }
        : { kind: "ready", ...last, call };
    },
  };
}
