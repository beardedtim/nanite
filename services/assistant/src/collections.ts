// The Collections the API sends with each Reply request: what Search can
// open, as `GET /v0/manifest` lists them. A service imports no @nanite/*
// package, so the shapes are written out here, read as the web app reads the
// Manifest: a Filter of a kind this service does not know, or one it cannot
// read, is dropped on its own; so is a Collection it cannot read.
import { z } from "zod";

const optionSchema = z.object({
  value: z.string(),
  label: z.string(),
});

const filterFields = {
  key: z.string().min(1),
  label: z.string(),
  description: z.string().optional(),
};

const finite = z.number().refine(Number.isFinite);

/** A Filter of a kind this service knows. Only what the Model is told of is kept. */
const filterSchema = z.discriminatedUnion("kind", [
  z.object({
    ...filterFields,
    kind: z.literal("choice"),
    /** Every value, for a choice whose values do not depend on the query; else absent. */
    options: z.array(optionSchema).optional(),
  }),
  z.object({
    ...filterFields,
    kind: z.literal("range"),
    min: finite.optional(),
    max: finite.optional(),
  }),
  z.object({
    ...filterFields,
    kind: z.literal("text"),
  }),
]);

/** The items that were read, the first of each ID or key: a later one with the same is dropped. */
function firstOfEach<T>(
  items: readonly (T | undefined)[],
  idOf: (item: T) => string,
): T[] {
  const kept = new Map<string, T>();
  for (const item of items) {
    if (item !== undefined && !kept.has(idOf(item))) {
      kept.set(idOf(item), item);
    }
  }
  return [...kept.values()];
}

/** `schema`, reading anything it cannot read as `undefined`, to be left out. */
function orSkipped<T extends z.ZodType>(schema: T) {
  return schema.optional().catch(undefined);
}

const collectionSchema = z
  .object({
    id: z.string().min(1),
    label: z.string(),
    description: z.string(),
    filters: z.array(orSkipped(filterSchema)),
  })
  .transform((collection): Collection => ({
    ...collection,
    filters: firstOfEach(collection.filters, ({ key }) => key),
  }));

/**
 * The envelope's `collections`: each Collection this service can read, the
 * first of any repeated ID. Left out (an older API) it reads as none.
 */
export const collectionsSchema = z
  .array(orSkipped(collectionSchema))
  .optional()
  .transform((collections): readonly Collection[] =>
    firstOfEach(collections ?? [], ({ id }) => id),
  );

export type FilterDefinition = z.infer<typeof filterSchema>;

/** A body of Passages Search can cover, with the Filters it offers. */
export interface Collection {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly filters: readonly FilterDefinition[];
}
