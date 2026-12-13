import type { User } from "../auth/verifyToken";

/** A part of the app a User can open. An object, so it can gain fields. */
interface Section {
  readonly id: "notes" | "assistant" | "search";
}

/** What the app needs to know about the signed-in User to build its pages. */
export interface Manifest {
  readonly user: { readonly id: string; readonly name: string };
  readonly sections: readonly Section[];
}

/** The Manifest for `user`. Every signed-in User gets every Section, in order. */
export function manifestFor(user: User): Manifest {
  return {
    user: { id: user.id, name: user.name },
    sections: [{ id: "notes" }, { id: "assistant" }, { id: "search" }],
  };
}
