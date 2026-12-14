import type { FeaturedPassages } from "@nanite/use-cases";
import { type ReactNode, useState } from "react";
import {
  type FeaturedPassageStore,
  FeaturedPassageStoreContext,
} from "./featuredPassageStoreContext";

interface FeaturedPassageStateProviderProps {
  /** Fixed for the provider's lifetime: the first one is kept. */
  readonly featured: FeaturedPassages;
  readonly children: ReactNode;
}

/**
 * Picks Home's featured passage once, when the app mounts, and holds it for
 * the whole page load: it stays the same while the User moves between pages,
 * and changes on reload. StrictMode may pick twice on mount; React keeps one.
 */
export function FeaturedPassageStateProvider({
  featured,
  children,
}: FeaturedPassageStateProviderProps) {
  const [store] = useState<FeaturedPassageStore>(() => ({
    passage: featured.pick(),
  }));
  return (
    <FeaturedPassageStoreContext value={store}>
      {children}
    </FeaturedPassageStoreContext>
  );
}
