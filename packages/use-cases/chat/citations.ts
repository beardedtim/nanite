import type { LookupPassage, Message } from "./conversation";

/**
 * Every Passage the Lookups in the Conversation returned, latest Lookup
 * first, as they gave them. Two Conversations whose Lookups returned the same
 * Passages give equal lists, so a caller can tell when the set changed.
 */
export function lookedUpPassages(
  messages: readonly Message[],
): readonly LookupPassage[] {
  return messages
    .toReversed()
    .flatMap((message) => message.parts.toReversed())
    .flatMap((part) => (part.kind === "lookup" ? part.passages : []));
}

/**
 * The Passage a Citation names: the one with ID `id` among `passages` (as
 * `lookedUpPassages` gives them), or `undefined` when no Lookup returned it.
 * Case is ignored, as Passage IDs are UUIDs; the first match, the latest
 * Lookup's, wins, as the Lookup gave it.
 *
 * A Citation is a `passage:<id>` link in a Reply. Only a Passage a Lookup
 * returned can be cited, so the Assistant cannot make one up.
 */
export function citedAmong(
  passages: readonly LookupPassage[],
  id: string,
): LookupPassage | undefined {
  const wanted = id.toLowerCase();
  return passages.find((passage) => passage.id.toLowerCase() === wanted);
}
