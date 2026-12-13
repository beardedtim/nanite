import type { ColorScheme } from "@nanite/use-cases";
import { createContext, use } from "react";

/** What the Color Scheme toggle needs from its parent. */
export interface ColorSchemeContract {
  /** The Color Scheme the app shows now. */
  readonly colorScheme: ColorScheme;
  /** Switches to the other Color Scheme, and keeps that as the User's choice. */
  readonly toggle: () => void;
}

export const ColorSchemeContext = createContext<ColorSchemeContract | null>(
  null,
);

export function useColorScheme(): ColorSchemeContract {
  const value = use(ColorSchemeContext);
  if (value === null) {
    throw new Error(
      "useColorScheme must be used inside a <ColorSchemeContext> provider",
    );
  }
  return value;
}
