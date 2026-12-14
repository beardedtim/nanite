import { err, ok, type Result } from "@nanite/lib";
import type {
  Collection,
  Manifest,
  ManifestApi,
  ManifestError,
  SignedInUser,
} from "@nanite/use-cases";
import { everySectionId } from "../shared/sectionIds";
import { inMemoryCollections } from "./fathersCorpus";
import { declared } from "./inMemoryCollection";

/** Whom the Manifest is for when the test names no one. */
const testUser: SignedInUser = { id: "user-test", name: "test" };

function manifestFor(
  user: SignedInUser,
  collections: readonly Collection[],
): Manifest {
  return {
    user: { id: user.id, name: user.name },
    sections: [...everySectionId],
    collections: structuredClone(collections),
  };
}

export interface InMemoryManifestOptions {
  /**
   * The User the Manifest is for, read when each `load` answers, as the real
   * API reads it from the token. While it returns `undefined`, `load` answers
   * `unauthorized`. Pass `InMemoryIdentity.currentUser` to name whoever is
   * signed in.
   */
  readonly currentUser?: () => SignedInUser | undefined;
  /**
   * A fixed Manifest every `load` answers; it wins over `currentUser` and
   * `collections`. When neither is given, `load` answers a test User with
   * every Section.
   */
  readonly manifest?: Manifest;
  /**
   * The Collections the Manifest lists, unless `manifest` is given. Default
   * the in-memory search's own (`inMemoryCollections`); pass an
   * `InMemorySearch`'s `collections` to list what it serves.
   */
  readonly collections?: readonly Collection[];
  /** Every `load` answers an `err` of this kind, until `succeed()`. */
  readonly failing?: ManifestError["kind"];
  /** Starts held, as if `hold()` were called first. */
  readonly holding?: boolean;
}

export interface InMemoryManifestApi extends ManifestApi {
  /** How many times `load` has been called, held calls included. */
  readonly calls: number;
  /** Makes every `load` from now on wait, before answering, until `release()`. */
  readonly hold: () => void;
  /**
   * Lets every held `load` answer, and stops holding: later loads answer at
   * once, until the next `hold()`.
   */
  readonly release: () => void;
  /** Stops failing: later answers are the Manifest. */
  readonly succeed: () => void;
}

/**
 * A `ManifestApi` kept in memory, for tests and `renderApp`. Each `load`
 * answers when it is released (at once, unless held by `holding` or
 * `hold()`): an `err` while `failing`, else the fixed `manifest`, else one
 * for `currentUser` with every Section and `collections`, else one for a
 * test User. Manifests are copied in and out, so callers never share one.
 */
export function createInMemoryManifestApi(
  options: InMemoryManifestOptions = {},
): InMemoryManifestApi {
  const fixed =
    options.manifest === undefined
      ? undefined
      : structuredClone(options.manifest);
  const collections = structuredClone(
    options.collections ?? inMemoryCollections.map(declared),
  );
  let { failing } = options;
  let holding = options.holding === true;
  let waiting: (() => void)[] = [];
  let calls = 0;

  function answer(): Result<Manifest, ManifestError> {
    if (failing !== undefined) {
      return err({
        kind: failing,
        detail: "load failed (in-memory Manifest told to fail)",
      });
    }
    if (fixed !== undefined) {
      return ok(structuredClone(fixed));
    }
    if (options.currentUser === undefined) {
      return ok(manifestFor(testUser, collections));
    }
    const user = options.currentUser();
    return user === undefined
      ? err({ kind: "unauthorized", detail: "No User is signed in." })
      : ok(manifestFor(user, collections));
  }

  return {
    get calls() {
      return calls;
    },
    hold: () => {
      holding = true;
    },
    release: () => {
      holding = false;
      const released = waiting;
      waiting = [];
      for (const resolve of released) {
        resolve();
      }
    },
    succeed: () => {
      failing = undefined;
    },
    load: async () => {
      calls += 1;
      if (holding) {
        await new Promise<void>((resolve) => {
          waiting.push(resolve);
        });
      }
      return answer();
    },
  };
}
