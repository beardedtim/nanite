import type { SearchEvent } from "./events";

export interface ForgetSearchInput {
  readonly searchId: string;
}

/**
 * Forgets a Search the app no longer shows: the next time it is asked for,
 * it is idle. Outcomes of its requests still in flight are then ignored; the
 * caller also aborts their signals. Pure, so it returns its event rather
 * than streaming it.
 */
export function forgetSearch(input: ForgetSearchInput): SearchEvent {
  return { type: "searchForgotten", searchId: input.searchId };
}
