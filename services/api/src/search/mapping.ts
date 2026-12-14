// Soren's answers in nanite's words.
import type {
  SorenFacet,
  SorenHit,
  SorenPassage,
  SorenPlaced,
  SorenSearch,
  SorenTraditionFacet,
} from "./sorenWire";
import type {
  FacetOption,
  Passage,
  PassageSummary,
  SearchPage,
  SearchQuery,
} from "./wire";

/** How many Passages a page holds. */
const pageSize = 10;

/** How much of a Passage's text its summary keeps, in characters. */
const summaryLength = 200;

const footnote = " (footnote)";

// The Type Filter's values, and the Soren source each one searches.
const sources = { writings: "ccel", bible: "bible" } as const;

/** Always offered, without counts: Soren does not count by source. */
const types: readonly FacetOption[] = [
  { value: "writings", label: "Writings", count: null },
  { value: "bible", label: "Bible", count: null },
];

const named: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
};

const entity = /&(?:#x(?<hex>[0-9a-f]+)|#(?<digits>\d+)|(?<name>[a-z]+));/giu;
const highestCodePoint = 0x10_ff_ff;
const hexadecimal = 16;
const decimal = 10;

/** What `entity` captures: one of the three. */
interface EntityParts {
  readonly hex?: string;
  readonly digits?: string;
  readonly name?: string;
}

// A replacer's last argument is the match's named groups.
function character(whole: string, ...rest: unknown[]): string {
  const { hex, digits, name } = rest.at(-1) as EntityParts;
  if (name !== undefined) {
    return named[name.toLowerCase()] ?? whole;
  }
  const codePoint =
    hex === undefined
      ? Number.parseInt(digits ?? "", decimal)
      : Number.parseInt(hex, hexadecimal);
  return codePoint <= highestCodePoint
    ? String.fromCodePoint(codePoint)
    : whole;
}

/** `html` with its character references decoded, in one pass; an unknown one is kept. */
function decoded(html: string): string {
  return html.replace(entity, character);
}

/** A snippet as plain text: Soren's `<b>` marks removed, its escapes decoded. */
function plain(snippet: string): string {
  return decoded(snippet.replaceAll(/<\/?b>/giu, ""));
}

/** The passage's own name, else the last part of where it sits, else its book's. */
function titleOf(placed: SorenPlaced): string {
  const sections = placed.section_path.filter((part) => part !== "");
  const title =
    placed.label === "" ? (sections.at(-1) ?? placed.title) : placed.label;
  return placed.kind === "note" ? `${title}${footnote}` : title;
}

function summarised(placed: SorenPlaced, summary: string): PassageSummary {
  return {
    id: String(placed.id),
    title: titleOf(placed),
    author: placed.by,
    work: placed.title,
    era: placed.era_label,
    traditions: placed.tradition_labels,
    summary,
  };
}

function option(facet: SorenFacet): FacetOption {
  return { value: facet.key, label: facet.name, count: facet.count };
}

/** Each tradition, then each of its families, labelled as Soren labels a Passage's. */
function traditionOptions(
  traditions: readonly SorenTraditionFacet[],
): FacetOption[] {
  return traditions.flatMap((tradition) => [
    option(tradition),
    ...(tradition.families ?? []).map((family) => ({
      value: family.key,
      label: `${tradition.name} (${family.name})`,
      count: family.count,
    })),
  ]);
}

function hitSummary(hit: SorenHit): PassageSummary {
  return summarised(hit, plain(hit.snippet));
}

/** The path and query of Soren's `GET /api/search` for `query`. */
export function sorenSearchPath(query: SearchQuery): string {
  const parameters = new URLSearchParams({
    q: query.q,
    source: query.type === undefined ? "all" : sources[query.type],
    limit: String(pageSize),
    offset: query.cursor === undefined ? "0" : String(Number(query.cursor)),
  });
  for (const name of ["author", "era", "tradition"] as const) {
    const value = query[name];
    if (value !== undefined) {
      parameters.set(name, value);
    }
  }
  return `/api/search?${parameters.toString()}`;
}

/** Soren's page as nanite's. */
export function searchPage(found: SorenSearch): SearchPage {
  return {
    passages: found.hits.map(hitSummary),
    total: found.total,
    next: found.next_offset === null ? null : String(found.next_offset),
    facets: {
      types,
      authors: found.facets.authors.map(option),
      eras: found.facets.eras.map(option),
      traditions: traditionOptions(found.facets.traditions),
    },
  };
}

/** Soren's passage as nanite's: its text as sent, its summary the text's start. */
export function passage(found: SorenPassage): Passage {
  return {
    ...summarised(
      found,
      Array.from(found.text).slice(0, summaryLength).join(""),
    ),
    text: found.text,
    source: found.where,
  };
}
