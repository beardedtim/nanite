import type { SectionId } from "@nanite/use-cases";

// A value list cannot come from `@nanite/use-cases` (adapters import only its
// types), so this one is checked against `SectionId` both ways: `satisfies`
// refuses an ID that is not a `SectionId`, and the type of `everySectionId`
// refuses a list that leaves one out.
const listed = [
  "notes",
  "assistant",
  "search",
] as const satisfies readonly SectionId[];

type UnlistedSectionId = Exclude<SectionId, (typeof listed)[number]>;

/**
 * Every Section this app knows, in the order the API lists them. Fails to
 * compile, naming the missing ID, when `SectionId` gains one not listed here.
 */
export const everySectionId: [UnlistedSectionId] extends [never]
  ? typeof listed
  : UnlistedSectionId = listed;
