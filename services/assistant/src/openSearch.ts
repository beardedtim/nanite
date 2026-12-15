// The `open_search` tool: opens Search for the User beside the Conversation,
// with a query and, if the Model names them, Collections and their Filters.
// It is built per Reply from the Collections the API sent. A call it can
// check becomes a `search:start` Feature Call, its `collections` in the web
// app's `CollectionSearch` shape; any other call is refused with what was
// wrong and what is allowed, so the Model can try again.
import { z } from "zod";
import type { Collection, FilterDefinition } from "./collections";
import type { ModelTool } from "./model/model";
import { replaySearch } from "./openSearchReplay";
import type { ReplyTool, ToolOutcome } from "./replyTool";

const openSearchName = "open_search";

const searchOpened = "Search is open for the User with that query.";

/** A Filter's value as the web app's Search reads it: with its kind. */
type FilterValue =
  | { readonly kind: "choice"; readonly value: string }
  | {
      readonly kind: "range";
      readonly from: number | null;
      readonly to: number | null;
    }
  | { readonly kind: "text"; readonly value: string };

/** One Collection a Search covers, and its Filters: the web app's `CollectionSearch`. */
interface CollectionSearch {
  readonly collectionId: string;
  readonly filters: Readonly<Record<string, FilterValue>>;
}

const argumentsSchema = z.object({
  query: z.string().trim().min(1),
  collections: z.unknown().optional(),
});

const namedSchema = z.array(
  z.object({
    collection: z.string(),
    filters: z.record(z.string(), z.unknown()).optional(),
  }),
);

const textValue = z.string().trim().min(1);

const finite = z.number().refine(Number.isFinite);

const rangeValue = z
  .object({ from: finite.optional(), to: finite.optional() })
  .refine(
    ({ from, to }) =>
      (from !== undefined || to !== undefined) &&
      (from === undefined || to === undefined || from <= to),
  );

/** `` `a`, `b` `` */
function listed(items: readonly string[]): string {
  return items.map((item) => `\`${item}\``).join(", ");
}

/** A value the Model could have meant, shown as it wrote it. */
function shown(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value);
}

function refused(reason: string): ToolOutcome {
  return { result: `That call was refused: ${reason}`, chunks: [] };
}

/** The value `filter` takes from what the Model wrote, or why it cannot. */
function filterValue(
  filter: FilterDefinition,
  written: unknown,
): FilterValue | string {
  switch (filter.kind) {
    case "choice": {
      const value = textValue.safeParse(written);
      if (!value.success) {
        return `\`${filter.key}\` takes one value, as text.`;
      }
      const values = filter.options?.map((option) => option.value);
      if (values !== undefined && !values.includes(value.data)) {
        return `\`${filter.key}\` has no value \`${value.data}\`; it has ${listed(values)}.`;
      }
      return { kind: "choice", value: value.data };
    }
    case "range": {
      const range = rangeValue.safeParse(written);
      return range.success
        ? {
            kind: "range",
            from: range.data.from ?? null,
            to: range.data.to ?? null,
          }
        : `\`${filter.key}\` takes \`{ "from": <number>, "to": <number> }\`, with at least one of them, and \`from\` not above \`to\`.`;
    }
    case "text": {
      const value = textValue.safeParse(written);
      return value.success
        ? { kind: "text", value: value.data }
        : `\`${filter.key}\` takes text that is not blank.`;
    }
    default:
      return filter satisfies never;
  }
}

/** The Filters of one named Collection, or why they cannot be read. */
function filtersOf(
  collection: Collection,
  written: Readonly<Record<string, unknown>>,
): Record<string, FilterValue> | string {
  const filters: Record<string, FilterValue> = {};
  for (const [key, value] of Object.entries(written)) {
    const filter = collection.filters.find((each) => each.key === key);
    if (filter === undefined) {
      return collection.filters.length === 0
        ? `\`${collection.id}\` has no Filters.`
        : `\`${collection.id}\` has no Filter \`${key}\`; it has ${listed(collection.filters.map((each) => each.key))}.`;
    }
    const read = filterValue(filter, value);
    if (typeof read === "string") {
      return read;
    }
    filters[key] = read;
  }
  return filters;
}

/** The Collections the Model named, checked against those there are, or why they cannot be read. */
function namedCollections(
  written: unknown,
  collections: readonly Collection[],
): CollectionSearch[] | string {
  const named = namedSchema.safeParse(written ?? []);
  if (!named.success) {
    return '`collections` must be a list of `{ "collection": <ID>, "filters": { <key>: <value> } }`.';
  }
  if (named.data.length > 0 && collections.length === 0) {
    return "there are no Collections to name now; call `open_search` with only a `query`.";
  }
  const searches: CollectionSearch[] = [];
  for (const { collection: id, filters } of named.data) {
    const collection = collections.find((each) => each.id === id);
    if (collection === undefined) {
      return `there is no Collection \`${shown(id)}\`; there are ${listed(collections.map((each) => each.id))}.`;
    }
    if (searches.some((each) => each.collectionId === id)) {
      return `the Collection \`${id}\` is named twice; name each once.`;
    }
    const read = filtersOf(collection, filters ?? {});
    if (typeof read === "string") {
      return read;
    }
    searches.push({ collectionId: id, filters: read });
  }
  return searches;
}

/** Checks one call, and opens Search when it can. */
function run(args: unknown, collections: readonly Collection[]): ToolOutcome {
  const parsed = argumentsSchema.safeParse(args);
  if (!parsed.success) {
    return refused("`open_search` needs a non-empty `query`.");
  }
  const { query } = parsed.data;
  const named = namedCollections(parsed.data.collections, collections);
  if (typeof named === "string") {
    return refused(named);
  }
  return {
    result: searchOpened,
    chunks: [
      {
        type: "featureCall",
        name: "search:start",
        args:
          named.length === 0
            ? { query }
            : {
                query,
                collections: named.map(({ collectionId, filters }) => ({
                  collectionId,
                  filters: { ...filters },
                })),
              },
      },
    ],
  };
}

/** The JSON Schema of a value `filter` takes. */
function valueSchema(filter: FilterDefinition): Record<string, unknown> {
  const description = filter.description ?? filter.label;
  switch (filter.kind) {
    case "choice":
      return filter.options === undefined
        ? { type: "string", minLength: 1, description }
        : {
            type: "string",
            enum: filter.options.map((option) => option.value),
            description,
          };
    case "range": {
      const end = {
        type: "number",
        ...(filter.min === undefined ? {} : { minimum: filter.min }),
        ...(filter.max === undefined ? {} : { maximum: filter.max }),
      };
      return {
        type: "object",
        properties: { from: end, to: end },
        additionalProperties: false,
        description,
      };
    }
    case "text":
      return { type: "string", minLength: 1, description };
    default:
      return filter satisfies never;
  }
}

/** The JSON Schema of the Collections the Model may name: one of them, with its own Filters. */
function collectionsSchema(
  collections: readonly Collection[],
): Record<string, unknown> {
  return {
    type: "array",
    description:
      "The Collections to search, each with its Filters. Leave it out to search every Collection.",
    items: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          enum: collections.map(({ id }) => id),
          description: "A Collection's ID",
        },
        filters: {
          type: "object",
          description: "The Collection's Filters to set, by key",
        },
      },
      required: ["collection"],
      additionalProperties: false,
      anyOf: collections.map((collection) => ({
        properties: {
          collection: { const: collection.id },
          filters: {
            type: "object",
            properties: Object.fromEntries(
              collection.filters.map((filter) => [
                filter.key,
                valueSchema(filter),
              ]),
            ),
            additionalProperties: false,
          },
        },
      })),
    },
  };
}

/** What the Model is offered: with no Collections, only a query. */
function offer(collections: readonly Collection[]): ModelTool {
  return {
    name: openSearchName,
    description:
      "Open Search for the User beside this Conversation, with a query and, optionally, the Collections to search and their Filters. You do not see its results.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          minLength: 1,
          description: "What to search for",
        },
        ...(collections.length === 0
          ? {}
          : { collections: collectionsSchema(collections) }),
      },
      required: ["query"],
      additionalProperties: false,
    },
  };
}

/** `open_search` over `collections`, the Collections the API sent with the Reply request. */
export function openSearchTool(collections: readonly Collection[]): ReplyTool {
  return {
    offer: offer(collections),
    run: (args) => Promise.resolve(run(args, collections)),
    replay: (part) => replaySearch(part, collections, searchOpened),
  };
}
