import type { ManifestEvent } from "./events";
import type { Manifest } from "./manifest";
import type { ManifestError, ManifestPorts } from "./ports";
import {
  manifestFailedMessage,
  reportingManifestFailures,
} from "./reportingManifestFailures";

function messageFor(error: ManifestError): string {
  switch (error.kind) {
    case "unauthorized":
      return manifestSessionEndedMessage;
    case "unavailable":
    case "unreadable":
      return manifestFailedMessage;
    default:
      error satisfies never;
      return manifestFailedMessage;
  }
}

async function* loading(
  ports: ManifestPorts,
): AsyncGenerator<ManifestEvent, Manifest | undefined> {
  yield { type: "manifestLoading" };
  const loaded = await ports.manifest.load();
  if (!loaded.ok) {
    yield { type: "manifestFailed", message: messageFor(loaded.error) };
    return undefined;
  }
  yield { type: "manifestLoaded", manifest: loaded.value };
  return loaded.value;
}

/** What the User sees when the API no longer accepts their Session. */
export const manifestSessionEndedMessage =
  "Your Session has ended. Sign out, then sign in again.";

/** Loading takes no options yet; the object keeps every use-case one shape. */
export type LoadManifestInput = Readonly<Record<string, never>>;

/**
 * Loads the signed-in User's Manifest. Returns it, or `undefined` when it
 * cannot be loaded. Never throws: every failure, an `err` or a bug, is
 * reported as `manifestFailed`.
 */
export async function* loadManifest(
  _input: LoadManifestInput,
  ports: ManifestPorts,
): AsyncGenerator<ManifestEvent, Manifest | undefined> {
  return yield* reportingManifestFailures(loading(ports), undefined);
}
