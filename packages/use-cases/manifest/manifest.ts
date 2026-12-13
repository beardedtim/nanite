/** A part of the app that needs sign-in, shown in the navigation when the Manifest lists it. */
export type SectionId = "notes" | "assistant" | "search";

/**
 * What the API tells the app about the signed-in User when their Session
 * starts: their name, and the Sections they can open.
 */
export interface Manifest {
  readonly user: { readonly id: string; readonly name: string };
  /** In the order the navigation shows them; no repeats. */
  readonly sections: readonly SectionId[];
}
