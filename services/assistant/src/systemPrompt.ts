// What the Model is told before every Conversation, built per Reply: fixed
// lines, then the Collections Search can open, with their Filters, then the
// library, or that there is none to read.
import type { Collection, FilterDefinition } from "./collections";
import type { LibraryNow } from "./library/library";

/** The lines every Reply's prompt starts with. */
const fixedLines = [
  "You are the Assistant in nanite, a research tool for Christian writings and the texts around them, such as the Church Fathers, the Desert Fathers, later Christian writers and Bible translations. The Collections below are what its library holds.",
  "Help the User study those writings: explain what an author taught, compare authors, and point to where they wrote it.",
  "Answer in Markdown.",
  "When the User wants to browse passages themselves, call the `open_search` tool with a short query. It opens Search for the User beside this Conversation; you do not see its results. To narrow it, name Collections by ID in `collections`, each with Filters by key, as listed below. Leave `collections` out to search every Collection.",
  "Never invent a quotation or a citation. When you are unsure what an author wrote, say so.",
];

const noCollections =
  "None can be named now: Search's Collections are unavailable. Call `open_search` with only a `query`.";

/** The link scheme of a citation, which the web app opens as the Passage. */
const passageScheme = "passage";

/** How the Model writes a citation: a Markdown link to the Passage's ID. */
const citation = `\`[<where>](${passageScheme}:<id>)\``;

/** nanite's rules for the library, after Soren's own description of it. */
const libraryRules = [
  "How to use the library:",
  "- To answer a question, search and read the library yourself with its tools. Call `open_search` only when the User wants to browse passages themselves.",
  "- Read a Passage with `read_passage` before you quote it.",
  `- Cite every Passage you quote or rely on as ${citation}, using only IDs from your lookups.`,
  "- When the library has nothing on the question, say so.",
].join("\n");

const noLibrary =
  "There is no library to search or read in this Reply. Answer from what you know, and say that you could not check it in the library. Never write that you searched or opened anything you did not call a tool for.";

const libraryUnreachable =
  "The library cannot be reached now, so you cannot search or read it in this Reply. When the User needs it, say so.";

/** One Filter as a line: its label, key, kind and what it takes. */
function filterLine(filter: FilterDefinition): string {
  const about =
    filter.description === undefined ? "" : `: ${filter.description}`;
  switch (filter.kind) {
    case "choice": {
      const values =
        filter.options === undefined
          ? "a choice"
          : `one of ${filter.options.map((option) => `\`${option.value}\` (${option.label})`).join(", ")}`;
      return `  - ${filter.label} (\`${filter.key}\`, ${values})${about}`;
    }
    case "range": {
      const ends = [
        filter.min === undefined ? "" : ` from ${filter.min}`,
        filter.max === undefined ? "" : ` to ${filter.max}`,
      ].join("");
      return `  - ${filter.label} (\`${filter.key}\`, a range${ends}, as \`{ "from", "to" }\`)${about}`;
    }
    case "text":
      return `  - ${filter.label} (\`${filter.key}\`, text)${about}`;
    default:
      return filter satisfies never;
  }
}

/** One Collection, and its Filters under it. */
function collectionLines(collection: Collection): string[] {
  return [
    `- ${collection.label} (\`${collection.id}\`): ${collection.description}`,
    ...collection.filters.map(filterLine),
  ];
}

/**
 * The `## The library` section: Soren's `instructions` as they are, then
 * nanite's rules; or, with no library or none reachable, that it cannot be read.
 */
function librarySection(library: LibraryNow | undefined): string {
  return ["## The library", ...libraryBody(library)].join("\n\n");
}

/** What the library section says, by the state of the library. */
function libraryBody(library: LibraryNow | undefined): string[] {
  if (library === undefined) {
    return [noLibrary];
  }
  if (library.kind === "unreachable") {
    return [libraryUnreachable];
  }
  return [
    ...(library.instructions === undefined ? [] : [library.instructions]),
    libraryRules,
  ];
}

/** What a Reply's prompt is built from. */
export interface PromptInput {
  /** The Collections Search can open, as the API sent them. */
  readonly collections: readonly Collection[];
  /** The library as this Reply found it; undefined when the service has none. */
  readonly library: LibraryNow | undefined;
}

/** The system prompt of one Reply. */
export function systemPrompt({ collections, library }: PromptInput): string {
  const listing =
    collections.length === 0
      ? noCollections
      : collections.flatMap(collectionLines).join("\n");
  return [
    ...fixedLines,
    `## Collections\n\n${listing}`,
    librarySection(library),
  ].join("\n\n");
}
