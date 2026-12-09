import { useLocation } from "wouter";

// Test support for a page that fails, not a test file.

/**
 * A page that fails at `/broken`, as a screen whose code cannot be fetched
 * would, and works everywhere else.
 */
export function BreaksAtBroken() {
  const [location] = useLocation();
  if (location === "/broken") {
    throw new Error("Failed to fetch dynamically imported module");
  }
  return <h1>Working page</h1>;
}
