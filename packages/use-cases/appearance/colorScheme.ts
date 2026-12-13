/** How the app is drawn: dark text on a light page, or light on a dark one. */
export type ColorScheme = "light" | "dark";

/**
 * The Color Scheme the app shows: the one the User chose, or, until they
 * choose, the one their system prefers.
 */
export function resolveColorScheme(
  chosen: ColorScheme | undefined,
  systemPrefersDark: boolean,
): ColorScheme {
  if (chosen !== undefined) {
    return chosen;
  }
  return systemPrefersDark ? "dark" : "light";
}

/** The other Color Scheme, for a toggle between the two. */
export function otherColorScheme(scheme: ColorScheme): ColorScheme {
  return scheme === "dark" ? "light" : "dark";
}
