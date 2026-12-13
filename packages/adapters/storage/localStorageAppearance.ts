import { err, ok, type Result } from "@nanite/lib";
import type {
  AppearanceError,
  AppearancePreferences,
  ColorScheme,
} from "@nanite/use-cases";
import { z } from "zod";

const defaultKey = "nanite:appearance";

// Versioned, so a later format can be told apart from this one.
const appearanceEntrySchema = z.object({
  version: z.literal(1),
  colorScheme: z.enum(["light", "dark"]),
});

function describe(cause: unknown): string {
  return cause instanceof Error
    ? `${cause.name}: ${cause.message}`
    : String(cause);
}

export interface LocalStorageAppearanceOptions {
  /** Defaults to `window.localStorage`, looked up on each call. */
  readonly storage?: Storage;
  /** Defaults to `nanite:appearance`. */
  readonly key?: string;
}

/**
 * The User's Color Scheme in `localStorage`, under one key holding
 * `{ version: 1, colorScheme }`.
 *
 * - No entry, or one that is not JSON or not in this format, loads as no
 *   choice: the app then follows the system, which is never wrong enough to
 *   report.
 * - A `Storage` call that throws (localStorage blocked, or a full quota) is
 *   an `unavailable` err.
 */
export function createLocalStorageAppearance({
  storage,
  key = defaultKey,
}: LocalStorageAppearanceOptions = {}): AppearancePreferences {
  // The only place storage is touched, looked up per call: touching a
  // blocked localStorage throws, which is an outage, not a bug.
  function fromStorage<T>(
    use: (current: Storage) => T,
  ): Result<T, AppearanceError> {
    try {
      return ok(use(storage ?? globalThis.localStorage));
    } catch (cause) {
      return err({ kind: "unavailable", detail: describe(cause) });
    }
  }

  function parse(raw: string): ColorScheme | undefined {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return undefined;
    }
    const parsed = appearanceEntrySchema.safeParse(json);
    return parsed.success ? parsed.data.colorScheme : undefined;
  }

  return {
    load: () => {
      const raw = fromStorage((current) => current.getItem(key));
      if (!raw.ok) {
        return raw;
      }
      return ok(raw.value === null ? undefined : parse(raw.value));
    },
    save: (colorScheme) => {
      const entry: z.input<typeof appearanceEntrySchema> = {
        version: 1,
        colorScheme,
      };
      const text = JSON.stringify(entry);
      return fromStorage((current) => {
        current.setItem(key, text);
      });
    },
  };
}
