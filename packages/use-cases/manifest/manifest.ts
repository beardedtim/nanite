import type { Collection } from "../search/search";

/** A part of the app that needs sign-in, shown in the navigation when the Manifest lists it. */
export type SectionId = "notes" | "assistant" | "search";

/**
 * What the API tells the app about the signed-in User when their Session
 * starts: their name, the Sections they can open, and the Collections Search
 * can cover.
 */
export interface Manifest {
  readonly user: { readonly id: string; readonly name: string };
  /** In the order the navigation shows them; no repeats. */
  readonly sections: readonly SectionId[];
  /**
   * In the order the Collection picker lists them; no repeated IDs. Empty
   * when search is unavailable.
   */
  readonly collections: readonly Collection[];
}
