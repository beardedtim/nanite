// nanite's search in Soren's words, and Soren's answers in nanite's.
import type {
  SorenFacet,
  SorenHit,
  SorenPassage,
  SorenPlaced,
  SorenRefusalCode,
  SorenSearch,
} from "./sorenWire";
import type {
  Collection,
  FacetOption,
  FilterValue,
  Passage,
  PassageRef,
  PassageSummary,
  SearchBody,
  SearchPage,
} from "./wire";

/** How many Passages a page holds. */
const pageSize = 10;

/** How much of a Passage's text its summary keeps, in characters. */
const summaryLength = 200;

const footnote = " (footnote)";

/** Why the API refuses a search, in its own words, for each way it can be wrong. */
const refusals = {
  invalid: "This is not a valid search.",
  emptyQuery: "Type something to search for.",
  unknownCollection: "This search names a Collection there is none of.",
  repeatedCollection: "This search names a Collection more than once.",
  unknownFilter: "This search sets a Filter its Collection does not offer.",
  wrongKind: "This search sets a Filter to a value of the wrong kind.",
  foreignCursor: "This search's cursor is not one the API made.",
} as const;

// Soren's error codes, kept out of the object literals: they are not camelCase.
const emptyQuery = "empty_query";
const unknownSource = "unknown_source";
const unknownFilter = "unknown_filter";
const invalidValue = "invalid_value";
const invalidCursor = "invalid_cursor";

/** Soren's 422 codes, as the API's refusals. */
const sorenRefusals: Readonly<Record<SorenRefusalCode, string>> = {
  [emptyQuery]: refusals.emptyQuery,
  [unknownSource]: refusals.unknownCollection,
  [unknownFilter]: refusals.unknownFilter,
  [invalidValue]: refusals.invalid,
  [invalidCursor]: refusals.foreignCursor,
};

const named: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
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

/** Who, which book, which era and which traditions, leaving out what is empty. */
function detailsOf(placed: SorenPlaced): PassageSummary["details"] {
  const details: [string, string | null][] = [
    ["By", placed.by],
    ["Work", placed.title],
    ["Era", placed.era_label],
    ["Tradition", placed.tradition_labels.join(", ")],
  ];
  return details.flatMap(([label, value]) =>
    value === null || value.trim() === "" ? [] : [{ label, value }],
  );
}

function summarised(
  placed: SorenPlaced,
  ref: PassageRef,
  summary: string,
): PassageSummary {
  return { ref, title: titleOf(placed), summary, details: detailsOf(placed) };
}

function option(facet: SorenFacet): FacetOption {
  return {
    value: facet.key,
    label: facet.name,
    count: facet.count,
    ...(facet.parent === undefined ? {} : { parent: facet.parent }),
  };
}

function hitSummary(hit: SorenHit): PassageSummary {
  return summarised(
    hit,
    { collectionId: hit.source, id: hit.id },
    plain(hit.snippet),
  );
}

/** A Filter value as Soren takes it: the value alone, a range as its ends. */
function sorenValue(value: FilterValue): unknown {
  switch (value.kind) {
    case "choice":
    case "text":
      return value.value;
    case "range":
      return {
        ...(value.from === null ? {} : { from: value.from }),
        ...(value.to === null ? {} : { to: value.to }),
      };
    default:
      return value satisfies never;
  }
}

/** Why the API refuses a search, or what it asks Soren for. */
export type SorenSearchRequest =
  | { readonly refused: string }
  | { readonly refused?: undefined; readonly body: unknown };

/**
 * The body of Soren's `POST /api/search` for `search`, or why the API refuses
 * it: a Collection `collections` does not list, or lists twice, a Filter the
 * Collection does not offer, or a value of another kind than the Filter's.
 * Each value is sent without its kind; the cursor as it came.
 */
export function sorenSearchRequest(
  search: SearchBody,
  collections: readonly Collection[],
): SorenSearchRequest {
  const seen = new Set<string>();
  const sources: { source: string; filters: Record<string, unknown> }[] = [];
  for (const { collectionId, filters } of search.collections) {
    const collection = collections.find(({ id }) => id === collectionId);
    if (collection === undefined) {
      return { refused: refusals.unknownCollection };
    }
    if (seen.has(collectionId)) {
      return { refused: refusals.repeatedCollection };
    }
    seen.add(collectionId);
    const sorenFilters: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(filters)) {
      const definition = collection.filters.find(
        (filter) => filter.key === key,
      );
      if (definition === undefined) {
        return { refused: refusals.unknownFilter };
      }
      if (definition.kind !== value.kind) {
        return { refused: refusals.wrongKind };
      }
      sorenFilters[key] = sorenValue(value);
    }
    sources.push({ source: collectionId, filters: sorenFilters });
  }
  return {
    body: {
      q: search.query,
      sources,
      limit: pageSize,
      ...(search.cursor === undefined ? {} : { cursor: search.cursor }),
    },
  };
}

/** The API's refusals for a cursor it did not pass on, and for a body it cannot read. */
export const { foreignCursor, invalid: invalidSearch } = refusals;

/** The API's refusal for Soren's 422 with `code`, or `undefined` for a code it does not know. */
export function refusalFor(code: string): string | undefined {
  return Object.hasOwn(sorenRefusals, code)
    ? sorenRefusals[code as SorenRefusalCode]
    : undefined;
}

/** Soren's page as nanite's. */
export function searchPage(found: SorenSearch): SearchPage {
  return {
    passages: found.hits.map(hitSummary),
    total: found.total,
    next: found.next_cursor,
    options: Object.fromEntries(
      Object.entries(found.facets).map(([source, byFilter]) => [
        source,
        Object.fromEntries(
          Object.entries(byFilter).map(([key, facets]) => [
            key,
            facets.map(option),
          ]),
        ),
      ]),
    ),
  };
}

/** Soren's passage as nanite's: its text as sent, its summary the text's start. */
export function passage(found: SorenPassage, collectionId: string): Passage {
  return {
    ...summarised(
      found,
      { collectionId, id: found.id },
      Array.from(found.text).slice(0, summaryLength).join(""),
    ),
    text: found.text,
    source: found.where,
  };
}
