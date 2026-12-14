// Soren's MCP answers, as nanite reads them: written from Soren's MCP
// contract (to live in `.docs/SOREN_MCP_CONTRACT.md`). Soren may add, not
// change: every key nanite does not read is dropped, and a key it reads that is
// missing or of the wrong type makes that one tool call fail.
import { z } from "zod";

// Soren's field names that are not camelCase, kept out of the object literals.
const nextCursor = "next_cursor";
const previousId = "previous_id";
const nextId = "next_id";

// The contract's tool names.
const searchPassages = "search_passages";
const readPassage = "read_passage";
const findAuthors = "find_authors";
const describeCorpus = "describe_corpus";

/** A Passage ID: Soren's passage UUID. */
const passageId = z.uuid();

/** What a hit and a Passage read both say of a Passage. */
const passageFields = {
  id: passageId,
  /** The request-side source key: nanite's Collection ID. */
  source: z.string(),
  /** The Passage's place, such as `Confessions › Book I › Chapter 1`. */
  where: z.string(),
  by: z.string(),
  /** The era's name; left out when unknown. */
  era: z.string().optional(),
  traditions: z.array(z.string()),
};

const facetValueSchema = z.object({
  key: z.string(),
  name: z.string(),
  count: z.int().nonnegative(),
});

/** `read_passage`: one Passage in full. */
const passageAnswerSchema = z.object({
  ...passageFields,
  text: z.string(),
  [previousId]: passageId.optional(),
  [nextId]: passageId.optional(),
});

/** `find_authors`: author keys for the `author` filter. */
const authorsAnswerSchema = z.object({
  authors: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      era: z.string().optional(),
      traditions: z.array(z.string()),
      passages: z.int().nonnegative(),
    }),
  ),
});

/** `describe_corpus`: the corpus in numbers. */
const corpusAnswerSchema = z.object({
  sources: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      description: z.string(),
      passages: z.int().nonnegative(),
      filters: z.array(
        z.object({
          key: z.string(),
          name: z.string(),
          kind: z.string(),
          values: z
            .array(
              z.object({
                key: z.string(),
                name: z.string(),
                passages: z.int().nonnegative(),
              }),
            )
            .optional(),
        }),
      ),
    }),
  ),
});

/** The tools the contract names, in its order. A tool Soren lists by another name is not offered. */
export const sorenToolNames = [
  searchPassages,
  readPassage,
  findAuthors,
  describeCorpus,
] as const;

export type SorenToolName = (typeof sorenToolNames)[number];

/** `search_passages`: one page of hits, ranked as one query. */
export const searchAnswerSchema = z.object({
  total: z.int().nonnegative(),
  [nextCursor]: z.string().nullable(),
  hits: z.array(z.object({ ...passageFields, snippet: z.string() })),
  facets: z.record(z.string(), z.record(z.string(), z.array(facetValueSchema))),
});

/** What each tool answers on success. */
export const answerSchemas = {
  [searchPassages]: searchAnswerSchema,
  [readPassage]: passageAnswerSchema,
  [findAuthors]: authorsAnswerSchema,
  [describeCorpus]: corpusAnswerSchema,
} as const satisfies Record<SorenToolName, z.ZodType>;

export type SearchAnswer = z.infer<typeof searchAnswerSchema>;
export type PassageAnswer = z.infer<typeof passageAnswerSchema>;

/** An `isError` answer's one text block, as JSON. */
export const errorAnswerSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

/** A tool as `tools/list` gives it: the fields nanite offers the Model. */
export const sorenToolSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  inputSchema: z.record(z.string(), z.unknown()),
});

/** The parts of a `search_passages` call a Lookup's label names. */
export const searchArgsSchema = z.object({
  query: z.string(),
  sources: z.array(z.object({ source: z.string() })).optional(),
});

/** The part of a `find_authors` call a Lookup's label names. */
export const authorsArgsSchema = z.object({ name: z.string().optional() });
