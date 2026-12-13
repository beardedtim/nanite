import type { Result } from "@nanite/lib";
import type { ColorScheme } from "./colorScheme";

/**
 * Why `AppearancePreferences` could not do what it was asked: storage
 * cannot be reached, as when the browser blocks or fills it. `detail` is for
 * logs, not for the User.
 */
export interface AppearanceError {
  readonly kind: "unavailable";
  readonly detail: string;
}

/**
 * Where the User's chosen Color Scheme is kept between visits. Synchronous,
 * so the first render already shows it. Each call reports an expected
 * failure as an `err` and never throws for one.
 */
export interface AppearancePreferences {
  /** `ok(undefined)` when the User has not chosen, or the choice is unreadable. */
  readonly load: () => Result<ColorScheme | undefined, AppearanceError>;
  readonly save: (scheme: ColorScheme) => Result<void, AppearanceError>;
}

/** What the User's system prefers, and word when that changes. */
export interface SystemAppearance {
  readonly prefersDark: () => boolean;
  /** Calls `onChange` whenever the preference changes. Returns an unsubscribe. */
  readonly subscribe: (onChange: () => void) => () => void;
}
