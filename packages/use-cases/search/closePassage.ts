import type { SearchEvent } from "./events";

export interface ClosePassageInput {
  readonly searchId: string;
}

/**
 * Closes the Search's open Passage, whatever state it is in. An open still in
 * flight is then ignored when it ends; the caller also aborts its signal.
 * Pure, so it returns its event rather than streaming it.
 */
export function closePassage(input: ClosePassageInput): SearchEvent {
  return { type: "passageClosed", searchId: input.searchId };
}
