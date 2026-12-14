import { z } from "zod";
import type { FeatureCallPart } from "../chat/conversation";
import type {
  CollectionFilters,
  CollectionSearch,
  FilterValue,
} from "./search";

const nonBlank = z.string().trim().min(1);

const finiteOrNull = z.number().refine(Number.isFinite).nullable();

/**
 * A Filter value as a Search holds it: with its kind; a range with at least
 * one end and `from` not above `to`; a choice or text value trimmed, never
 * blank.
 */
const filterValueSchema: z.ZodType<FilterValue> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("choice"), value: nonBlank }),
  z
    .object({ kind: z.literal("range"), from: finiteOrNull, to: finiteOrNull })
    .refine(
      ({ from, to }) =>
        (from !== null || to !== null) &&
        (from === null || to === null || from <= to),
    ),
  z.object({ kind: z.literal("text"), value: nonBlank }),
]);

/**
 * One Collection a Launch names, as a Search's `CollectionSearch`. A Filter
 * value it cannot read is dropped on its own; no Filters reads as none.
 */
const collectionSearchSchema = z.object({
  collectionId: nonBlank,
  filters: z
    .record(z.string().min(1), filterValueSchema.optional().catch(undefined))
    .optional()
    .transform((filters): CollectionFilters =>
      Object.fromEntries(
        Object.entries(filters ?? {}).filter(
          (entry): entry is [string, FilterValue] => entry[1] !== undefined,
        ),
      ),
    ),
});

/**
 * What `search:start` takes. A query that is blank once trimmed is refused;
 * keys it does not know are ignored, so a newer Assistant can add args.
 * `collections` that is not a list is ignored too, and so is each Collection
 * in it that cannot be read.
 */
const searchStartArgsSchema = z.object({
  query: nonBlank,
  collections: z
    .array(collectionSearchSchema.optional().catch(undefined))
    .catch([])
    .optional()
    .transform((collections): CollectionSearch[] =>
      (collections ?? []).filter((collection) => collection !== undefined),
    ),
});

/** The Feature Call that starts a Search: `search:start { query, collections? }`. */
export const searchStartName = "search:start";

/** What a `search:start` Feature Call asks for. */
export interface SearchStart {
  /** The query to search for, trimmed. */
  readonly query: string;
  /**
   * The Collections to search, each with its Filters, as the call named
   * them; absent when it named none it could read. Not yet checked against
   * the Manifest.
   */
  readonly collections?: readonly CollectionSearch[];
}

/**
 * Reads a Feature Call as `search:start`: its trimmed query, and the
 * Collections it names, when the name is `search:start` and the args hold a
 * query that is not blank, otherwise `undefined`. Pure; never throws.
 */
export function readSearchStart(
  part: FeatureCallPart,
): SearchStart | undefined {
  if (part.name !== searchStartName) {
    return undefined;
  }
  const args = searchStartArgsSchema.safeParse(part.args);
  if (!args.success) {
    return undefined;
  }
  const { query, collections } = args.data;
  return collections.length === 0 ? { query } : { query, collections };
}
