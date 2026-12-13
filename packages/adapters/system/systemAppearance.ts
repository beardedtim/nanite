import type { SystemAppearance } from "@nanite/use-cases";

const darkQuery = "(prefers-color-scheme: dark)";

/** What the browser says the system prefers, from `prefers-color-scheme`. */
export const systemAppearance: SystemAppearance = {
  prefersDark: () => globalThis.matchMedia(darkQuery).matches,
  subscribe: (onChange) => {
    const query = globalThis.matchMedia(darkQuery);
    query.addEventListener("change", onChange);
    return () => {
      query.removeEventListener("change", onChange);
    };
  },
};
