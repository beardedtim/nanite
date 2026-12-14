import type {
  Collection,
  FilterDefinition,
  Passage,
  PassageDetail,
} from "@nanite/use-cases";

type Choice = Extract<FilterDefinition, { kind: "choice" }>;
type Range = Extract<FilterDefinition, { kind: "range" }>;
type Text = Extract<FilterDefinition, { kind: "text" }>;

/** What a Passage shows under its title, leaving out what it does not have. */
function detailsOf(passage: CorpusPassage): PassageDetail[] {
  const details: [string, string | null][] = [
    ["By", passage.author],
    ["Work", passage.work],
    ["Era", passage.era],
    [
      "Tradition",
      passage.traditions.length === 0 ? null : passage.traditions.join(", "),
    ],
  ];
  return details.flatMap(([label, value]) =>
    value === null || value === "" ? [] : [{ label, value }],
  );
}

/**
 * A Passage as the in-memory corpus keeps it: its facts as fields, from which
 * the search derives the Filters it applies and the `details` it shows.
 */
export interface CorpusPassage {
  /** Unique within its Collection. */
  readonly id: string;
  readonly title: string;
  readonly author: string | null;
  readonly work: string | null;
  readonly era: string | null;
  readonly traditions: readonly string[];
  /** About when it was written, as a year AD, or `null` when unknown. */
  readonly year: number | null;
  readonly summary: string;
  readonly text: string;
  readonly source: string;
}

/**
 * A Filter the in-memory search knows how to apply, by key: `author` and
 * `era` match a Passage's own exactly; `tradition` matches any one of its
 * traditions, or the family one sits under; `year` is a range of years,
 * both ends included; `work` matches when the work's title contains the text,
 * in any case.
 */
export type InMemoryFilter =
  | (Choice & { readonly key: "author" | "era" | "tradition" })
  | (Range & { readonly key: "year" })
  | (Text & { readonly key: "work" });

/** A Collection the in-memory search serves, with its Passages. */
export interface InMemoryCollection extends Collection {
  readonly filters: readonly InMemoryFilter[];
  /** In the order results and options keep. */
  readonly passages: readonly CorpusPassage[];
  /** The family each tradition sits under (`Greek` → `Eastern`), if any. */
  readonly families?: ReadonlyMap<string, string>;
}

/** The Collection as the Manifest declares it, without its Passages. */
export function declared({
  id,
  label,
  description,
  filters,
}: InMemoryCollection): Collection {
  return structuredClone({ id, label, description, filters });
}

/** A corpus Passage in the port's shape, referenced in `collectionId`. */
export function passageOf(
  collectionId: string,
  passage: CorpusPassage,
): Passage {
  return {
    ref: { collectionId, id: passage.id },
    title: passage.title,
    summary: passage.summary,
    details: detailsOf(passage),
    text: passage.text,
    source: passage.source,
  };
}
