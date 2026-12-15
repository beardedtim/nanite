import {
  type Collection,
  citedAmong,
  type LookupPassage,
  lookedUpPassages,
  type Message,
} from "@nanite/use-cases";
import { useCallback, useMemo } from "react";

/**
 * The Passage a Citation in `messages` names, as the Chat contract's
 * `resolveCitation`: one a Lookup in the Conversation returned, in a
 * Collection the Manifest lists (`collections`), so that it can open. Any
 * other Citation is plain text, so the Assistant cannot make one up.
 *
 * The function keeps its identity while the Lookups' Passages and the
 * Collections do. A Reply streaming text changes `messages` on every chunk;
 * a new function then would re-render every earlier Reply's text. Nothing
 * a User sees shows that, so no screen test checks it: keep the identity
 * when changing this.
 */
export function useCitations(
  messages: readonly Message[],
  collections: readonly Collection[],
): (id: string) => LookupPassage | undefined {
  // The Passages as JSON: equal while no Lookup adds one, whatever streams.
  const passagesJson = useMemo(
    () => JSON.stringify(lookedUpPassages(messages)),
    [messages],
  );
  const passages = useMemo(
    () => JSON.parse(passagesJson) as readonly LookupPassage[],
    [passagesJson],
  );
  return useCallback(
    (id: string) => {
      const passage = citedAmong(passages, id);
      return passage !== undefined &&
        collections.some(({ id: listed }) => listed === passage.collectionId)
        ? passage
        : undefined;
    },
    [passages, collections],
  );
}
