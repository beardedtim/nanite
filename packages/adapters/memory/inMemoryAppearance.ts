import { ok } from "@nanite/lib";
import type {
  AppearancePreferences,
  ColorScheme,
  SystemAppearance,
} from "@nanite/use-cases";

export interface InMemoryAppearanceOptions {
  /** The Color Scheme already chosen. Defaults to none. */
  readonly chosen?: ColorScheme;
  /** Whether the system prefers dark. Defaults to `false`. */
  readonly prefersDark?: boolean;
}

/** In-memory appearance ports, with a system preference tests can change. */
export interface InMemoryAppearance {
  readonly preferences: AppearancePreferences;
  readonly system: SystemAppearance;
  /** What was last saved, or `undefined`. */
  readonly chosen: () => ColorScheme | undefined;
  /** Changes what the system prefers, as the OS setting would. */
  readonly setPrefersDark: (prefersDark: boolean) => void;
}

export function createInMemoryAppearance({
  chosen: initialChoice,
  prefersDark: initiallyDark = false,
}: InMemoryAppearanceOptions = {}): InMemoryAppearance {
  let chosen = initialChoice;
  let prefersDark = initiallyDark;
  const listeners = new Set<() => void>();

  return {
    preferences: {
      load: () => ok(chosen),
      save: (scheme) => {
        chosen = scheme;
        return ok();
      },
    },
    system: {
      prefersDark: () => prefersDark,
      subscribe: (onChange) => {
        listeners.add(onChange);
        return () => {
          listeners.delete(onChange);
        };
      },
    },
    chosen: () => chosen,
    setPrefersDark: (next) => {
      prefersDark = next;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}
