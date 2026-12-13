import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import type { ManifestEvent } from "./events";
import { loadManifest, manifestSessionEndedMessage } from "./loadManifest";
import { manifestFailedMessage } from "./reportingManifestFailures";
import {
  aManifest,
  fakeManifestApi,
  rejectingManifestApi,
  throwingManifestApi,
} from "./testPorts";

describe("loadManifest", () => {
  it("reports loading, then the Manifest, and returns it", async () => {
    const manifest = aManifest({ sections: ["assistant"] });
    const { api, calls } = fakeManifestApi({ manifest });

    const { events, result } = await drain(loadManifest({}, { manifest: api }));

    expect(events).toStrictEqual([
      { type: "manifestLoading" },
      { type: "manifestLoaded", manifest },
    ]);
    expect(result).toStrictEqual(manifest);
    expect(calls()).toBe(1);
  });

  it.each([
    ["unauthorized", "Your Session has ended. Sign out, then sign in again."],
    [
      "unavailable",
      "Could not load the app. Check your connection, then try again.",
    ],
    [
      "unreadable",
      "Could not load the app. Check your connection, then try again.",
    ],
  ] as const)(
    "reports a failure, with a message for the User, when the API is %s",
    async (kind, message) => {
      const { api } = fakeManifestApi({ failing: kind });

      const { events, result } = await drain(
        loadManifest({}, { manifest: api }),
      );

      expect(events).toStrictEqual([
        { type: "manifestLoading" },
        { type: "manifestFailed", message },
      ]);
      expect(result).toBeUndefined();
    },
  );

  it("exports the messages it reports", async () => {
    const { events } = await drain(
      loadManifest(
        {},
        { manifest: fakeManifestApi({ failing: "unauthorized" }).api },
      ),
    );

    expect(events.at(-1)).toStrictEqual({
      type: "manifestFailed",
      message: manifestSessionEndedMessage,
    });
    expect(manifestFailedMessage).toBe(
      "Could not load the app. Check your connection, then try again.",
    );
  });
});

// A Manifest API that throws or rejects is a bug, not the API failing: the
// safety net reports it, and the use-case still returns `undefined`.
describe.each([
  ["throws", throwingManifestApi],
  ["rejects", rejectingManifestApi],
])("loadManifest on a Manifest API that %s", (_how, api) => {
  it("ends in manifestFailed and returns undefined, without throwing", async () => {
    const { events, result } = await drain(loadManifest({}, { manifest: api }));

    expect(events).toStrictEqual([
      { type: "manifestLoading" },
      { type: "manifestFailed", message: manifestFailedMessage },
    ] satisfies ManifestEvent[]);
    expect(result).toBeUndefined();
  });
});

describe("reportingManifestFailures", () => {
  it("reports a failure instead of throwing when something goes wrong after its first event", async () => {
    const generator = loadManifest({}, { manifest: fakeManifestApi().api });
    await generator.next();

    expect(await generator.throw(new Error("boom"))).toStrictEqual({
      done: false,
      value: { type: "manifestFailed", message: manifestFailedMessage },
    });
    expect(await generator.next()).toStrictEqual({
      done: true,
      value: undefined,
    });
  });

  it("keeps its fallback when something goes wrong after the failure is reported", async () => {
    const generator = loadManifest({}, { manifest: fakeManifestApi().api });
    await generator.next();
    await generator.throw(new Error("boom"));

    expect(await generator.throw(new Error("again"))).toStrictEqual({
      done: true,
      value: undefined,
    });
  });
});
