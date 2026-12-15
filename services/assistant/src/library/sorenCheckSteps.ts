// The steps of the Soren check (`sorenCheck.ts`): reading Soren's
// `instructions` and tools, and calling one tool and reading its answer with
// the schemas in `sorenWire.ts`, as the library does.
import { isDeepStrictEqual } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { z } from "zod";
import {
  errorAnswerSchema,
  type SorenToolName,
  sorenToolNames,
  sorenToolSchema,
} from "./sorenWire";

/** The longest `instructions` the contract allows. */
const instructionsMaxLength = 4000;

const clientInfo = { name: "nanite-soren-check", version: "0.0.0" };

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The JSON in a result's first text block, or `undefined` when it has none. */
function textJson(content: unknown): unknown {
  const block = Array.isArray(content)
    ? content.find((each) => isRecord(each) && each.type === "text")
    : undefined;
  if (!(isRecord(block) && typeof block.text === "string")) {
    return undefined;
  }
  try {
    return JSON.parse(block.text);
  } catch {
    return undefined;
  }
}

async function connected({ url, timeLimitMs }: Soren): Promise<Client> {
  const client = new Client(clientInfo);
  await client.connect(new StreamableHTTPClientTransport(url), {
    signal: AbortSignal.timeout(timeLimitMs),
  });
  return client;
}

function checkInstructions(instructions: string | undefined): Found {
  if (instructions === undefined || instructions.trim() === "") {
    return wrong("Soren sent no instructions");
  }
  if (instructions.length > instructionsMaxLength) {
    return wrong(
      `they are ${instructions.length} characters, more than ${instructionsMaxLength}`,
    );
  }
  return ok(plural(instructions.length, "character", "characters"));
}

function checkTools(tools: readonly unknown[]): Found {
  const problems = sorenToolNames.flatMap((name) => {
    const listed = tools.find((tool) => isRecord(tool) && tool.name === name);
    if (listed === undefined) {
      return [`${name} is not listed`];
    }
    if (!sorenToolSchema.safeParse(listed).success) {
      return [`${name} has no inputSchema object`];
    }
    return isRecord(listed) && isRecord(listed.outputSchema)
      ? []
      : [`${name} declares no outputSchema`];
  });
  return problems.length === 0
    ? ok(sorenToolNames.join(", "))
    : wrong(problems.join("; "));
}

/** The Soren being checked, and how long each step has. */
export interface Soren {
  readonly url: URL;
  readonly timeLimitMs: number;
}

/** What one step found: `ok` with what it saw, or what was wrong. */
export type Found =
  | { readonly ok: true; readonly saw: string }
  | { readonly ok: false; readonly wrong: string };

/** An answer as nanite reads it, or what was wrong with it. */
export type Read<T> =
  | { readonly ok: true; readonly answer: T }
  | { readonly ok: false; readonly wrong: string };

export function ok(saw: string): Found {
  return { ok: true, saw };
}

export function wrong(why: string): Found {
  return { ok: false, wrong: why };
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Reads `instructions` and the tools, in one session. */
export async function readListing(
  soren: Soren,
): Promise<{ readonly instructions: Found; readonly tools: Found }> {
  let client: Client | undefined;
  try {
    client = await connected(soren);
    const instructions = client.getInstructions();
    const page = await client.listTools(
      {},
      { signal: AbortSignal.timeout(soren.timeLimitMs) },
    );
    return {
      instructions: checkInstructions(instructions),
      tools: checkTools(page.tools),
    };
  } catch (cause) {
    const failed = wrong(`Soren could not be read: ${messageOf(cause)}`);
    return { instructions: failed, tools: failed };
  } finally {
    await client?.close();
  }
}

/** One call of a tool: its name, its arguments, and how its answer reads. */
export interface ToolCall<T> {
  readonly name: SorenToolName;
  readonly args: Readonly<Record<string, unknown>>;
  readonly schema: z.ZodType<T>;
}

/**
 * Makes `call` in a session of its own, as a Reply does, and reads its answer
 * as the library does: an `isError` is a failure, and a success must be
 * `structuredContent` that the call's schema reads, sent also as the same
 * JSON in a text block.
 */
export async function callTool<T>(
  soren: Soren,
  { name, args, schema }: ToolCall<T>,
): Promise<Read<T>> {
  let client: Client | undefined;
  try {
    client = await connected(soren);
    const result = await client.callTool(
      { name, arguments: { ...args } },
      undefined,
      { signal: AbortSignal.timeout(soren.timeLimitMs) },
    );
    if (result.isError === true) {
      const error = errorAnswerSchema.safeParse(textJson(result.content));
      return {
        ok: false,
        wrong: error.success
          ? `Soren answered ${error.data.error.code}: ${error.data.error.message}`
          : "Soren answered an error nanite cannot read",
      };
    }
    const content = result.structuredContent;
    if (content === undefined) {
      return { ok: false, wrong: "the answer has no structuredContent" };
    }
    const answer = schema.safeParse(content);
    if (!answer.success) {
      return {
        ok: false,
        wrong: `the answer does not match the contract:\n${z.prettifyError(answer.error)}`,
      };
    }
    if (!isDeepStrictEqual(textJson(result.content), content)) {
      return {
        ok: false,
        wrong: "its text block is not the same JSON as its structuredContent",
      };
    }
    return { ok: true, answer: answer.data };
  } catch (cause) {
    return { ok: false, wrong: `the call failed: ${messageOf(cause)}` };
  } finally {
    await client?.close();
  }
}
