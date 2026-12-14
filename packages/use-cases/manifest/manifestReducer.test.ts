import { describe, expect, it } from "vitest";
import type { ManifestEvent } from "./events";
import {
  initialManifestState,
  type ManifestState,
  manifestReducer,
} from "./manifestReducer";
import { aManifest } from "./testPorts";

const held = aManifest();
const fresh = aManifest({
  user: { id: "user-2", name: "Bob" },
  sections: ["assistant"],
});
const message =
  "Could not load the app. Check your connection, then try again.";

const idle: ManifestState = initialManifestState;
const loading: ManifestState = {
  status: "loading",
  manifest: undefined,
  error: undefined,
};
const loaded: ManifestState = {
  status: "loaded",
  manifest: held,
  error: undefined,
};
const failed: ManifestState = {
  status: "failed",
  manifest: undefined,
  error: "Your Session has ended. Sign out, then sign in again.",
};

const everyStatus = [
  ["idle", idle],
  ["loading", loading],
  ["loaded", loaded],
  ["failed", failed],
] as const;

describe("manifestReducer", () => {
  it("starts idle, with no Manifest and no error", () => {
    expect(initialManifestState).toStrictEqual({
      status: "idle",
      manifest: undefined,
      error: undefined,
    });
  });

  it.each(everyStatus)(
    "is loading from %s, clearing the Manifest and any error",
    (_status, state) => {
      expect(manifestReducer(state, { type: "manifestLoading" })).toStrictEqual(
        loading,
      );
    },
  );

  it.each(everyStatus)(
    "is loaded with the new Manifest from %s, with no error",
    (_status, state) => {
      expect(
        manifestReducer(state, { type: "manifestLoaded", manifest: fresh }),
      ).toStrictEqual({ status: "loaded", manifest: fresh, error: undefined });
    },
  );

  it.each(everyStatus)(
    "is failed with the message from %s, dropping any Manifest",
    (_status, state) => {
      expect(
        manifestReducer(state, { type: "manifestFailed", message }),
      ).toStrictEqual({
        status: "failed",
        manifest: undefined,
        error: message,
      });
    },
  );

  it("leaves state alone for an event it does not know", () => {
    const unknown = { type: "manifestExpired" } as unknown as ManifestEvent;

    expect(manifestReducer(loaded, unknown)).toBe(loaded);
  });
});
