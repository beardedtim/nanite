// The fake Soren's answers to its tools, written from Soren's MCP contract:
// a success is the object as structured content and as JSON in one text
// block; a failure is `isError` with `{ error: { code, message } }`.
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  authors,
  extraTool,
  type FakeSource,
  nextCursor,
  nothingQuery,
  passages,
  secondPage,
  sources,
} from "./sorenMcpCorpus";

/** The most hits a page holds. */
const maxLimit = 20;
const defaultLimit = 8;

/** A failure: `isError`, with `{ error: { code, message } }` as JSON in one text block. */
function refusal(code: string, message: string): CallToolResult {
  return {
    isError: true,
    content: [
      { type: "text", text: JSON.stringify({ error: { code, message } }) },
    ],
  };
}

type Args = Readonly<Record<string, unknown>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const keys = (items: readonly { key: string }[]): string =>
  items.map(({ key }) => `\`${key}\``).join(", ");

/** A refusal of one source's filters, or the source's own hits, or none when it matches nothing. */
function filtered(
  source: FakeSource,
  filters: unknown,
): CallToolResult | "nothing" | "all" {
  if (filters === undefined) {
    return "all";
  }
  if (!isRecord(filters)) {
    return refusal(
      "invalid_value",
      "`filters` must be an object of filter keys and values.",
    );
  }
  let matchesNothing = false;
  for (const [key, value] of Object.entries(filters)) {
    const filter = source.filters.find((each) => each.key === key);
    if (filter === undefined) {
      return refusal(
        "unknown_filter",
        `The source \`${source.key}\` has no filter \`${key}\`; it has ${keys(source.filters)}.`,
      );
    }
    if (typeof value !== "string" || value.trim() === "") {
      return refusal(
        "invalid_value",
        `The filter \`${key}\` takes one non-blank string.`,
      );
    }
    if (
      filter.values !== undefined &&
      !filter.values.some((each) => each.key === value)
    ) {
      return refusal(
        "invalid_value",
        `The filter \`${key}\` has no value \`${value}\`; it has ${keys(filter.values)}.`,
      );
    }
    // A choice with no fixed list: an author key that does not exist matches nothing.
    if (key === "author" && !authors.some((author) => author.key === value)) {
      matchesNothing = true;
    }
  }
  return matchesNothing ? "nothing" : "all";
}

/** The sources a search covers, or its refusal. */
function searchedSources(
  asked: unknown,
): CallToolResult | { source: FakeSource; matches: boolean }[] {
  if (asked === undefined) {
    return sources.map((source) => ({ source, matches: true }));
  }
  if (!Array.isArray(asked)) {
    return refusal(
      "invalid_value",
      "`sources` must be a list of `{ source, filters? }`.",
    );
  }
  const covered: { source: FakeSource; matches: boolean }[] = [];
  for (const item of asked) {
    const key = isRecord(item) ? item.source : undefined;
    const source = sources.find((each) => each.key === key);
    if (!isRecord(item) || source === undefined) {
      return refusal(
        "unknown_source",
        `There is no source \`${String(key)}\`; the sources are ${keys(sources)}.`,
      );
    }
    if (covered.some((each) => each.source === source)) {
      return refusal(
        "unknown_source",
        `The source \`${source.key}\` is named twice.`,
      );
    }
    const scope = filtered(source, item.filters);
    if (typeof scope !== "string") {
      return scope;
    }
    covered.push({ source, matches: scope === "all" });
  }
  return covered;
}

function searchPassages(args: Args): CallToolResult {
  const { query, mode = "any", limit = defaultLimit, cursor } = args;
  if (typeof query !== "string" || query.trim() === "") {
    return refusal("invalid_value", "`query` must be a few words, not blank.");
  }
  if (typeof mode !== "string" || !["any", "all", "phrase"].includes(mode)) {
    return refusal("invalid_value", "`mode` must be `any`, `all` or `phrase`.");
  }
  if (
    !Number.isInteger(limit) ||
    (limit as number) < 1 ||
    (limit as number) > maxLimit
  ) {
    return refusal(
      "invalid_value",
      "`limit` must be a whole number from 1 to 20.",
    );
  }
  if (cursor !== undefined && cursor !== secondPage) {
    return refusal(
      "invalid_cursor",
      "That cursor was not made by Soren; search again without it.",
    );
  }
  const covered = searchedSources(args.sources);
  if (!Array.isArray(covered)) {
    return covered;
  }
  const matching = covered
    .filter(({ matches }) => matches && !query.includes(nothingQuery))
    .map(({ source }) => source);
  const total = matching.reduce((sum, source) => sum + source.total, 0);
  const firstPage = cursor === undefined;
  return answer({
    total,
    [nextCursor]: firstPage && total > matching.length ? secondPage : null,
    hits: firstPage
      ? matching.map(({ hit }) => hit).slice(0, limit as number)
      : [],
    facets: Object.fromEntries(
      matching.map((source) => [source.key, source.facets]),
    ),
  });
}

/** A UUID, in any case. */
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

function readPassage(args: Args): CallToolResult {
  const { id } = args;
  if (typeof id !== "string" || !uuid.test(id)) {
    return refusal("invalid_value", "`id` must be a passage ID, a UUID.");
  }
  const passage = passages[id.toLowerCase()];
  return passage === undefined
    ? refusal(
        "not_found",
        `No passage has the ID ${id.toLowerCase()}; it may have changed, so search again.`,
      )
    : answer(passage);
}

/** Lower case, with accents taken off. */
function folded(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/** Authors by name or alias in `source`. It ignores `era`, `tradition` and `limit`. */
function findAuthors(args: Args): CallToolResult {
  const { name = "", source = "ccel" } = args;
  if (typeof name !== "string") {
    return refusal("invalid_value", "`name` must be text.");
  }
  if (!sources.some((each) => each.key === source)) {
    return refusal(
      "unknown_source",
      `There is no source \`${String(source)}\`; the sources are ${keys(sources)}.`,
    );
  }
  const found =
    source === "ccel"
      ? authors.filter((author) =>
          [author.name, ...author.aliases].some((each) =>
            folded(each).includes(folded(name)),
          ),
        )
      : [];
  return answer({
    authors: found.map(({ aliases: _aliases, ...author }) => author),
  });
}

function describeCorpus(): CallToolResult {
  return answer({
    sources: sources.map((source) => ({
      key: source.key,
      name: source.name,
      description: source.description,
      passages: source.passages,
      filters: source.filters.map((filter) => ({ ...filter, kind: "choice" })),
    })),
  });
}

/** A success: the object as structured content, and as JSON in one text block. */
export function answer(body: unknown): CallToolResult {
  return {
    structuredContent: body as Record<string, unknown>,
    content: [{ type: "text", text: JSON.stringify(body) }],
  };
}

/** The fake's own answer to a call. */
export function fakeSorenAnswer(name: string, args: Args): CallToolResult {
  switch (name) {
    case "search_passages":
      return searchPassages(args);
    case "read_passage":
      return readPassage(args);
    case "find_authors":
      return findAuthors(args);
    case "describe_corpus":
      return describeCorpus();
    case extraTool.name:
      return answer({});
    default:
      return refusal("invalid_value", `There is no tool named ${name}.`);
  }
}
