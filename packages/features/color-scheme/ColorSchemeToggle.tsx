import { IconButton } from "@chakra-ui/react";
import { useColorScheme, useColorSchemeActions } from "./ColorSchemeContext";

/** A crescent: what pressing the button turns on. */
function MoonIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path
        d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.75"
      />
    </svg>
  );
}

/** A sun: what pressing the button again goes back to. */
function SunIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.75"
      />
    </svg>
  );
}

/**
 * Switches the app between light and dark. A toggle button: its name stays
 * "Dark theme" and `aria-pressed` says whether it is on, so assistive tech
 * reads the state rather than a label that flips. The icon shows where a
 * press leads.
 */
export function ColorSchemeToggle() {
  const { colorScheme } = useColorScheme();
  const { toggle } = useColorSchemeActions();
  const dark = colorScheme === "dark";

  return (
    <IconButton
      aria-label="Dark theme"
      aria-pressed={dark}
      onClick={toggle}
      size="sm"
      variant="outline"
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </IconButton>
  );
}
