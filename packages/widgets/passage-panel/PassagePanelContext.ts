import type { PassageState } from "@nanite/use-cases";
import { createContext, use } from "react";

/** What the PassagePanel widget needs from its parent. */
export interface PassagePanelContract {
  /** The Passage to show. The panel renders nothing while it is `closed`. */
  readonly passage: PassageState;
  /**
   * The label of the Collection the Passage comes from, when the Search
   * covers more than one Collection; else `null`.
   */
  readonly collectionLabel: string | null;
  /** Opens the same Passage again, after it failed to open. */
  readonly retry: () => void;
  /** Closes the panel. */
  readonly close: () => void;
}

export const PassagePanelContext = createContext<PassagePanelContract | null>(
  null,
);

export function usePassagePanel(): PassagePanelContract {
  const value = use(PassagePanelContext);
  if (value === null) {
    throw new Error(
      "usePassagePanel must be used inside a <PassagePanelContext> provider",
    );
  }
  return value;
}
