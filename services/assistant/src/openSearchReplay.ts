// A past `search:start` Feature Call, read back as the `open_search` call
// that made it: the Filters' values in the shape the Model writes them, and
// in the order the Collection lists its Filters, since storage reorders keys.
import { z } from "zod";
import type { Collection } from "./collections";
import type { FeatureCallPart, ReplayedCall } from "./replyTool";

/** A `search:start` Feature Call's arguments, as `run` wrote them and storage kept them. */
const filterValueSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("choice"), value: z.string() }),
  z.object({
    kind: z.literal("range"),
    from: z.number().nullable(),
    to: z.number().nullable(),
  }),
  z.object({ kind: z.literal("text"), value: z.string() }),
]);

/** A Filter's value as `open_search` stores it: with its kind. */
type FilterValue = z.infer<typeof filterValueSchema>;

const startSchema = z.object({
  query: z.string(),
  collections: z
    .array(
      z.object({
        collectionId: z.string(),
        filters: z.record(z.string(), filterValueSchema),
      }),
    )
    .optional(),
});

/** A Filter's value as the Model writes it: `filterValue` read backwards. */
function writtenValue(value: FilterValue): unknown {
  switch (value.kind) {
    case "choice":
    case "text":
      return value.value;
    case "range":
      return {
        ...(value.from === null ? {} : { from: value.from }),
        ...(value.to === null ? {} : { to: value.to }),
      };
    default:
      return value satisfies never;
  }
}

/**
 * The keys of `filters` in the order `collection` lists its Filters, then any
 * it does not list. Storage does not keep the order the Model wrote them in.
 */
function filterKeys(
  filters: Readonly<Record<string, FilterValue>>,
  collection: Collection | undefined,
): string[] {
  const listedKeys = (collection?.filters ?? [])
    .map(({ key }) => key)
    .filter((key) => key in filters);
  return [
    ...listedKeys,
    ...Object.keys(filters)
      .filter((key) => !listedKeys.includes(key))
      .sort((one, other) => one.localeCompare(other)),
  ];
}

/**
 * The `open_search` call that made a `search:start` Feature Call, in the
 * Model's own shape, with `result`, what the Model read of it.
 */
export function replaySearch(
  part: FeatureCallPart,
  collections: readonly Collection[],
  result: string,
): ReplayedCall | undefined {
  if (part.name !== "search:start") {
    return undefined;
  }
  const start = startSchema.safeParse(part.args);
  if (!start.success) {
    return undefined;
  }
  const named = (start.data.collections ?? []).map(
    ({ collectionId, filters }) => {
      const keys = filterKeys(
        filters,
        collections.find(({ id }) => id === collectionId),
      );
      return keys.length === 0
        ? { collection: collectionId }
        : {
            collection: collectionId,
            filters: Object.fromEntries(
              keys.flatMap((key) => {
                const value = filters[key];
                return value === undefined ? [] : [[key, writtenValue(value)]];
              }),
            ),
          };
    },
  );
  return {
    arguments: JSON.stringify(
      named.length === 0
        ? { query: start.data.query }
        : { query: start.data.query, collections: named },
    ),
    result,
  };
}
