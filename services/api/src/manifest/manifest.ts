import type { User } from "../auth/verifyToken";
import type { Collection } from "../search/wire";

/** A part of the app a User can open. An object, so it can gain fields. */
interface Section {
  readonly id: "notes" | "assistant" | "search";
}

/** What the app needs to know about the signed-in User to build its pages. */
export interface Manifest {
  readonly user: { readonly id: string; readonly name: string };
  readonly sections: readonly Section[];
  /** What Search can cover, in the order the app lists them; none when Soren has not been reached. */
  readonly collections: readonly Collection[];
}

/**
 * The Manifest for `user`, with `collections`. Every signed-in User gets every
 * Section, in order, and every Collection.
 */
export function manifestFor(
  user: User,
  collections: readonly Collection[],
): Manifest {
  return {
    user: { id: user.id, name: user.name },
    sections: [{ id: "notes" }, { id: "assistant" }, { id: "search" }],
    collections,
  };
}
