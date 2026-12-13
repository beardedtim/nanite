import type { ColorScheme } from "@nanite/use-cases";
import { createContext, use } from "react";

/** How the app is drawn, and how the User changes it. */
export interface ColorSchemeStore {
  readonly colorScheme: ColorScheme;
  /** Switches to the other Color Scheme and keeps it as the User's choice. */
  readonly toggle: () => void;
}

/**
 * App-private: how the shell reaches the Color Scheme. Features never see
 * it; the shell turns it into their contracts.
 */
export const ColorSchemeStoreContext = createContext<ColorSchemeStore | null>(
  null,
);

export function useColorSchemeStore(): ColorSchemeStore {
  const value = use(ColorSchemeStoreContext);
  if (value === null) {
    throw new Error(
      // biome-ignore lint/security/noSecrets: an error message, not a secret.
      "useColorSchemeStore must be used inside a <ColorSchemeStateProvider>",
    );
  }
  return value;
}
