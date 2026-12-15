import type { PassageRef, SearchResults } from "@nanite/use-cases";
import { createContext, use } from "react";

/** What the PassageList widget reads from its parent. */
export interface PassageListContract {
  /** The query the results are for, as the empty state quotes it. */
  readonly query: string;
  /** Whether any Filter is set, so the empty state can say so. */
  readonly filtered: boolean;
  readonly results: SearchResults;
  /**
   * The label of each Collection the Search covers, by ID, when it covers
   * more than one, so each Passage can say where it comes from; else `null`.
   */
  readonly collectionLabels: Readonly<Record<string, string>> | null;
  /** The Passage open (or opening) in the passage panel, or `null`. */
  readonly openRef: PassageRef | null;
  /**
   * The Passage the User has just closed, or `null`. Its button takes focus
   * and scrolls into view when this changes to it, and when the list appears
   * with it, so the User is back where they were in the results.
   */
  readonly returnTo: PassageRef | null;
}

/** What the PassageList widget asks its parent to do. */
export interface PassageListActions {
  /** Opens this Passage in the passage panel. */
  readonly open: (ref: PassageRef) => void;
  /** Searches again for the same query and Filters, after a failure. */
  readonly retry: () => void;
  /** Loads the next page. Called only while the results have one. */
  readonly loadMore: () => void;
}

export const PassageListContext = createContext<PassageListContract | null>(
  null,
);

export const PassageListActionsContext =
  createContext<PassageListActions | null>(null);

export function usePassageList(): PassageListContract {
  const value = use(PassageListContext);
  if (value === null) {
    throw new Error(
      "usePassageList must be used inside a <PassageListContext> provider",
    );
  }
  return value;
}

export function usePassageListActions(): PassageListActions {
  const value = use(PassageListActionsContext);
  if (value === null) {
    throw new Error(
      "usePassageListActions must be used inside a <PassageListActionsContext> provider",
    );
  }
  return value;
}
