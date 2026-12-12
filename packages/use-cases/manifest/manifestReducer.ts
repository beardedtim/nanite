import type { ManifestEvent } from "./events";
import type { Manifest } from "./manifest";

export type ManifestStatus = "idle" | "loading" | "loaded" | "failed";

export interface ManifestState {
  readonly status: ManifestStatus;
  /** Set only while `loaded`. */
  readonly manifest: Manifest | undefined;
  /** A message for the User; set only while `failed`. */
  readonly error: string | undefined;
}

/** Before any Manifest has been asked for. */
export const initialManifestState: ManifestState = {
  status: "idle",
  manifest: undefined,
  error: undefined,
};

/** Gives each Manifest event its meaning. Pure. */
export function manifestReducer(
  state: ManifestState,
  event: ManifestEvent,
): ManifestState {
  switch (event.type) {
    case "manifestLoading":
      return { status: "loading", manifest: undefined, error: undefined };
    case "manifestLoaded":
      return { status: "loaded", manifest: event.manifest, error: undefined };
    case "manifestFailed":
      return { status: "failed", manifest: undefined, error: event.message };
    default:
      // The compiler proves every event is handled; at runtime an unknown
      // event leaves state alone.
      event satisfies never;
      return state;
  }
}
