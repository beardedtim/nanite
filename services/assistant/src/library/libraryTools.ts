// Soren's tools as Reply tools: each call goes to Soren, its answer is read
// with the contract's schemas, and it adds one Lookup to the Reply, whose
// label the service writes. Every failure is a result the Model reads and a
// failed Lookup, never a failed Reply.
import type { Collection } from "../collections";
import type { LookupPassage, ReplyChunk } from "../replies/wire";
import type { ReplyTool, ToolOutcome } from "../replyTool";
import type { CallSoren, SorenResult, SorenTool } from "./library";
import {
  answerSchemas,
  authorsArgsSchema,
  errorAnswerSchema,
  type PassageAnswer,
  type SearchAnswer,
  type SorenToolName,
  searchArgsSchema,
} from "./sorenWire";

/** What the Model reads of an answer it cannot use. */
const unreadable = "That call failed: Soren's answer could not be read.";
const unreachable = "That call failed: the library could not be reached.";
const timedOut = "That call failed: the library did not answer in time.";
const notAnObject =
  "That call was refused: its arguments are not a JSON object.";

/** The label of a Lookup that failed, whichever tool it called. */
const failedLabel = "Could not search the library";

/** A Lookup chunk. */
function lookup(label: string, passages: readonly LookupPassage[]): ReplyChunk {
  return { type: "lookup", label, ok: true, passages };
}

/** A failed call: what the Model reads, and a failed Lookup. */
function failed(result: string): ToolOutcome {
  return {
    result,
    chunks: [{ type: "lookup", label: failedLabel, ok: false, passages: [] }],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The text of the result's first text block, or undefined. */
function textBlock(result: SorenResult): string | undefined {
  const block = result.content.find(
    (each) => isRecord(each) && each.type === "text",
  );
  return isRecord(block) && typeof block.text === "string"
    ? block.text
    : undefined;
}

/** The JSON in the result's first text block, or undefined. */
function textJson(result: SorenResult): unknown {
  const text = textBlock(result);
  if (text === undefined) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * A good answer as the Model reads it: Soren's own JSON as sent (its
 * structured content, or else its text block), so keys Soren adds reach the
 * Model too. nanite itself reads only the fields its schemas name.
 */
function asSent(result: SorenResult): string {
  return result.structuredContent === undefined
    ? (textBlock(result) ?? "")
    : JSON.stringify(result.structuredContent);
}

/** `a`, `a and b`, `a, b and c`. */
function listed(items: readonly string[]): string {
  const last = items.at(-1) ?? "";
  return items.length < 2
    ? last
    : `${items.slice(0, -1).join(", ")} and ${last}`;
}

function matches(total: number): string {
  return total === 1 ? "1 match" : `${total} matches`;
}

/** Where a search looked: the library, or its sources by Collection label (the key when no Collection has it). */
function searchedIn(
  sources: readonly { readonly source: string }[] | undefined,
  collections: readonly Collection[],
): string {
  if (sources === undefined || sources.length === 0) {
    return "the library";
  }
  return listed(
    sources.map(
      ({ source }) =>
        collections.find((collection) => collection.id === source)?.label ??
        source,
    ),
  );
}

function searchLookup(
  args: unknown,
  answer: SearchAnswer,
  collections: readonly Collection[],
): ReplyChunk {
  const asked = searchArgsSchema.safeParse(args);
  const query = asked.success ? `“${asked.data.query}” ` : "";
  const where = searchedIn(asked.data?.sources, collections);
  return lookup(
    `Searched ${query}in ${where}: ${matches(answer.total)}`,
    answer.hits.map((hit) => ({
      collectionId: hit.source,
      id: hit.id,
      where: hit.where,
    })),
  );
}

function readLookup(answer: PassageAnswer): ReplyChunk {
  return lookup(`Read ${answer.where}`, [
    { collectionId: answer.source, id: answer.id, where: answer.where },
  ]);
}

function authorsLookup(args: unknown): ReplyChunk {
  const name = authorsArgsSchema.safeParse(args).data?.name;
  return lookup(
    name === undefined
      ? "Looked up authors"
      : `Looked up authors named “${name}”`,
    [],
  );
}

/** The Lookup a good answer adds, and the answer as the Model reads it. */
function answered(
  name: SorenToolName,
  args: unknown,
  result: SorenResult,
  collections: readonly Collection[],
): ToolOutcome {
  if (result.isError) {
    const error = errorAnswerSchema.safeParse(textJson(result));
    return failed(error.success ? error.data.error.message : unreadable);
  }
  const content = result.structuredContent ?? textJson(result);
  const read = (() => {
    switch (name) {
      case "search_passages": {
        const answer = answerSchemas.search_passages.safeParse(content);
        return answer.success
          ? { chunk: searchLookup(args, answer.data, collections) }
          : undefined;
      }
      case "read_passage": {
        const answer = answerSchemas.read_passage.safeParse(content);
        return answer.success ? { chunk: readLookup(answer.data) } : undefined;
      }
      case "find_authors": {
        const answer = answerSchemas.find_authors.safeParse(content);
        return answer.success ? { chunk: authorsLookup(args) } : undefined;
      }
      case "describe_corpus": {
        const answer = answerSchemas.describe_corpus.safeParse(content);
        return answer.success
          ? { chunk: lookup("Looked at what the library holds", []) }
          : undefined;
      }
      default:
        return name satisfies never;
    }
  })();
  return read === undefined
    ? failed(unreadable)
    : { result: asSent(result), chunks: [read.chunk] };
}

/**
 * `schema` without any `pattern`, at any depth. Together decodes a tool's
 * arguments against its schema, and reads a pattern as the whole string,
 * not a part of it: Soren's `"pattern": "\\S"` (not blank) let the Model
 * write only one character. Soren still checks every call against its own.
 */
function withoutPatterns(schema: unknown): unknown {
  if (Array.isArray(schema)) {
    return schema.map(withoutPatterns);
  }
  if (!isRecord(schema)) {
    return schema;
  }
  return Object.fromEntries(
    Object.entries(schema)
      .filter(
        ([key, value]) => !(key === "pattern" && typeof value === "string"),
      )
      .map(([key, value]) => [key, withoutPatterns(value)]),
  );
}

/** One of Soren's tools, offered as Soren describes it, without patterns. */
function libraryTool(
  tool: SorenTool,
  call: CallSoren,
  collections: readonly Collection[],
): ReplyTool {
  return {
    offer: {
      name: tool.name,
      description: tool.description,
      parameters: withoutPatterns(tool.inputSchema) as Readonly<
        Record<string, unknown>
      >,
    },
    run: async (args, signal) => {
      if (!isRecord(args)) {
        return failed(notAnObject);
      }
      const outcome = await call(tool.name, args, signal);
      switch (outcome.kind) {
        case "answered":
          return answered(tool.name, args, outcome.result, collections);
        case "unreachable":
          return failed(unreachable);
        case "timedOut":
          return failed(timedOut);
        // Nothing reads it: the Reply is over.
        case "aborted":
        case "unreadable":
          return failed(unreadable);
        default:
          return outcome satisfies never;
      }
    },
  };
}

/** Soren's tools for one Reply, labelling searches with the Reply's Collections. */
export function libraryTools(
  tools: readonly SorenTool[],
  call: CallSoren,
  collections: readonly Collection[],
): ReplyTool[] {
  return tools.map((tool) => libraryTool(tool, call, collections));
}
