import type { PassageState } from "@nanite/use-cases";
import { createContext, use } from "react";

/**
 * What the Passage feature reads from its parent: one Passage, shown on its
 * own with no Search around it. Passage does not know how the Passage was
 * opened.
 */
export interface PassageContract {
  /** The Passage to show. Passage renders nothing while it is `closed`. */
  readonly passage: PassageState;
}

/** What the Passage feature asks its parent to do: open it again, or close it. */
export interface PassageActions {
  /** Opens the same Passage again, after it failed to open. */
  readonly retry: () => void;
  /** Closes the Passage. */
  readonly close: () => void;
}

export const PassageContext = createContext<PassageContract | null>(null);

export const PassageActionsContext = createContext<PassageActions | null>(null);

export function usePassage(): PassageContract {
  const value = use(PassageContext);
  if (value === null) {
    throw new Error(
      "usePassage must be used inside a <PassageContext> provider",
    );
  }
  return value;
}

export function usePassageActions(): PassageActions {
  const value = use(PassageActionsContext);
  if (value === null) {
    throw new Error(
      "usePassageActions must be used inside a <PassageActionsContext> provider",
    );
  }
  return value;
}
