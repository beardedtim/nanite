import type { Passage } from "@nanite/use-cases";
import { createContext, use } from "react";

/** Home's featured passage: one per page load. */
export interface FeaturedPassageStore {
  readonly passage: Passage;
}

/**
 * App-private: how Home reaches the featured passage below
 * `FeaturedPassageStateProvider`. Features never see it.
 */
export const FeaturedPassageStoreContext =
  createContext<FeaturedPassageStore | null>(null);

export function useFeaturedPassageStore(): FeaturedPassageStore {
  const value = use(FeaturedPassageStoreContext);
  if (value === null) {
    throw new Error(
      "useFeaturedPassageStore must be used inside a <FeaturedPassageStateProvider>",
    );
  }
  return value;
}
