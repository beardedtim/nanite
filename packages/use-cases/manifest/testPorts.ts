import { err, ok } from "@nanite/lib";
import type { Manifest } from "./manifest";
import type { ManifestApi, ManifestError } from "./ports";

/**
 * In-memory ports for the Manifest use-case tests. Not exported from the
 * package: apps use the adapters' in-memory Manifest API.
 */

export function aManifest(overrides: Partial<Manifest> = {}): Manifest {
  return {
    user: { id: "user-1", name: "Alice Liddell" },
    sections: ["notes", "assistant"],
    collections: [],
    ...overrides,
  };
}

/**
 * Answers `load` with `manifest`, or with an `err` of kind `failing` when
 * given one. Records how many times it was called.
 */
export function fakeManifestApi(
  options: {
    readonly manifest?: Manifest;
    readonly failing?: ManifestError["kind"];
  } = {},
) {
  let calls = 0;
  const api: ManifestApi = {
    load: () => {
      calls += 1;
      return Promise.resolve(
        options.failing === undefined
          ? ok(options.manifest ?? aManifest())
          : err({
              kind: options.failing,
              detail: `${options.failing} in test`,
            }),
      );
    },
  };
  return { api, calls: () => calls };
}

/** A Manifest API whose `load` throws before it returns a promise: a bug. */
export const throwingManifestApi: ManifestApi = {
  load: () => {
    throw new Error("a bug in the Manifest API");
  },
};

/** A Manifest API whose `load` returns a promise that rejects: a bug. */
export const rejectingManifestApi: ManifestApi = {
  load: () => Promise.reject(new Error("a bug in the Manifest API")),
};
