import type { NavigationLink } from "@nanite/features";
import type { SectionId } from "@nanite/use-cases";

/** Where each Section lives, and what the navigation calls it. */
export const sectionLinks: Readonly<Record<SectionId, NavigationLink>> = {
  notes: { href: "/notes", label: "Notes" },
  assistant: { href: "/assistant", label: "Assistant" },
  search: { href: "/search", label: "Search" },
};
