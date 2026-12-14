// How Soren checks a `POST /api/search` body before it searches, and the 422
// it answers when one fails (Soren's `src/soren/api/sources.py`, "Errors").
import { z } from "zod";
import { isSorenCursor, json } from "./sorenAnswers";

const unprocessable = 422;
const mostHits = 100;

/** The body's shape, apart from `q`: anything else is `invalid_value`. */
const bodySchema = z.object({
  sources: z
    .array(
      z.object({
        source: z.string(),
        filters: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .min(1),
  limit: z.int().min(1).max(mostHits).optional(),
  cursor: z.string().nullable().optional(),
  mode: z.enum(["any", "all", "phrase"]).optional(),
  notes: z.enum(["include", "exclude", "only"]).optional(),
  facets: z.boolean().optional(),
});

/** A filter value Soren takes: one non-blank string with no NUL. */
const valueSchema = z
  .string()
  .refine((value) => value.trim() !== "" && !value.includes("\0"));

interface DeclaredSource {
  readonly key: string;
  readonly filters: readonly { readonly key: string }[];
}

type Scope = z.infer<typeof bodySchema>["sources"][number];

/** Soren's 422 on `POST /api/search`, with `code`. */
function refusal(
  code: string,
  extra: Readonly<Record<string, string>> = {},
): Response {
  return json(
    { error: { code, message: `refused: ${code}`, ...extra } },
    unprocessable,
  );
}

/** The 422 for one scope of the request, or `undefined` when Soren takes it. */
function scopeRefusal(
  scope: Scope,
  declared: DeclaredSource | undefined,
  seen: Set<string>,
): Response | undefined {
  const { source } = scope;
  if (declared === undefined || seen.has(source)) {
    return refusal("unknown_source", { source });
  }
  seen.add(source);
  for (const [filter, value] of Object.entries(scope.filters ?? {})) {
    if (!declared.filters.some(({ key }) => key === filter)) {
      return refusal("unknown_filter", { source, filter });
    }
    if (!valueSchema.safeParse(value).success) {
      return refusal("invalid_value", { source, filter });
    }
  }
  return undefined;
}

/** The 422 Soren answers `request` with, given its `sources`, or `undefined` when it searches. */
export function sorenRefusalOf(
  request: unknown,
  sources: readonly DeclaredSource[],
): Response | undefined {
  const query = z.object({ q: z.string().trim().min(1) }).safeParse(request);
  if (!query.success) {
    return refusal("empty_query");
  }
  const body = bodySchema.safeParse(request);
  if (!body.success) {
    return refusal("invalid_value");
  }
  const seen = new Set<string>();
  for (const scope of body.data.sources) {
    const declared = sources.find(({ key }) => key === scope.source);
    const refused = scopeRefusal(scope, declared, seen);
    if (refused !== undefined) {
      return refused;
    }
  }
  const { cursor } = body.data;
  return typeof cursor === "string" && !isSorenCursor(cursor)
    ? refusal("invalid_cursor")
    : undefined;
}

export { refusal as sorenRefusal };
