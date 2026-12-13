import type { ManifestState } from "@nanite/use-cases";
import { createContext, use } from "react";

/** The signed-in User's Manifest: what the reducer holds, and how to reload it. */
export interface ManifestStore {
  /** `idle` while no User is signed in. */
  readonly state: ManifestState;
  /** Loads the Manifest again for the User signed in now, if any. */
  readonly retry: () => void;
}

/**
 * App-private: how the shells below `ManifestStateProvider` reach the
 * Manifest. Features never see it; the shells turn it into their contracts.
 */
export const ManifestStoreContext = createContext<ManifestStore | null>(null);

export function useManifestStore(): ManifestStore {
  const value = use(ManifestStoreContext);
  if (value === null) {
    throw new Error(
      "useManifestStore must be used inside a <ManifestStateProvider> element",
    );
  }
  return value;
}
