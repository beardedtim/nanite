import type { PassageState } from "@nanite/use-cases";
import { createContext, use } from "react";

/**
 * What the Passage feature needs from its parent: one Passage, shown on its
 * own with no Search around it, and the ability to open it again or close
 * it. Passage does not know how the Passage was opened.
 */
export interface PassageContract {
  /** The Passage to show. Passage renders nothing while it is `closed`. */
  readonly passage: PassageState;
  /** Opens the same Passage again, after it failed to open. */
  readonly retry: () => void;
  /** Closes the Passage. */
  readonly close: () => void;
}

export const PassageContext = createContext<PassageContract | null>(null);

export function usePassage(): PassageContract {
  const value = use(PassageContext);
  if (value === null) {
    throw new Error(
      "usePassage must be used inside a <PassageContext> provider",
    );
  }
  return value;
}
