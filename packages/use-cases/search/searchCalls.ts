import { z } from "zod";
import type { FeatureCallPart } from "../chat/conversation";

/**
 * What `search:start` takes. A query that is blank once trimmed is refused;
 * keys it does not know are ignored, so a newer Assistant can add args.
 */
const searchStartArgsSchema = z.object({ query: z.string().trim().min(1) });

/** The Feature Call that starts a Search: `search:start { query }`. */
export const searchStartName = "search:start";

/** What a `search:start` Feature Call asks for. */
export interface SearchStart {
  /** The query to search for, trimmed. */
  readonly query: string;
}

/**
 * Reads a Feature Call as `search:start`: its trimmed query when the name is
 * `search:start` and the args hold a query that is not blank, otherwise
 * `undefined`. Pure; never throws.
 */
export function readSearchStart(
  part: FeatureCallPart,
): SearchStart | undefined {
  if (part.name !== searchStartName) {
    return undefined;
  }
  const args = searchStartArgsSchema.safeParse(part.args);
  return args.success ? { query: args.data.query } : undefined;
}
