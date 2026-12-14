import type { Passage } from "@nanite/use-cases";
import { desertFathers } from "./desertFathers";
import { fathersAfterNicaea } from "./fathersAfterNicaea";
import { fathersBeforeNicaea } from "./fathersBeforeNicaea";
import {
  type InMemoryCollection,
  type InMemoryFilter,
  passageOf,
} from "./inMemoryCollection";

const author: InMemoryFilter = {
  kind: "choice",
  key: "author",
  label: "Author",
};

const year: InMemoryFilter = {
  kind: "range",
  key: "year",
  label: "Year",
  description: "About when it was written, AD.",
  min: 1,
  max: 500,
  step: 1,
};

const work: InMemoryFilter = {
  kind: "text",
  key: "work",
  label: "Work",
  placeholder: "Title of the work",
};

/**
 * The Church Fathers from Clement of Rome to Augustine, apart from the Desert
 * Fathers. Its tradition Filter nests each tradition under its family.
 */
const churchFathers: InMemoryCollection = {
  id: "fathers",
  label: "Church Fathers",
  description:
    "Writings of the Church Fathers, from Clement of Rome to Augustine.",
  filters: [
    author,
    { kind: "choice", key: "era", label: "Era" },
    {
      kind: "choice",
      key: "tradition",
      label: "Tradition",
      description: "A family takes in every tradition under it.",
    },
    year,
    work,
  ],
  passages: [...fathersBeforeNicaea, ...fathersAfterNicaea],
  families: new Map([
    ["Greek", "Eastern"],
    ["Syriac", "Eastern"],
    ["Latin", "Western"],
  ]),
};

/** The Desert Fathers' writings: the Life of Antony, Jerome's Lives, and Cassian. */
const desertFathersCollection: InMemoryCollection = {
  id: "desert",
  label: "Desert Fathers",
  description: "Lives and sayings of the monks of the Egyptian desert.",
  filters: [author, year, work],
  passages: desertFathers,
};

/**
 * The Collections the in-memory search serves by default, in the order the
 * in-memory Manifest lists them. Each `text` is a short excerpt of Schaff's
 * public-domain translations (ANF, NPNF1, NPNF2) as printed, copied word for
 * word from CCEL (ccel.org), archaic forms and punctuation included; `source`
 * names the series, volume, work and chapter. The titles and summaries are
 * our own. Ordered by era, so the era options come out in date order, and
 * kept in three files only for length.
 */
export const inMemoryCollections: readonly InMemoryCollection[] = [
  churchFathers,
  desertFathersCollection,
];

/** Every Passage of `inMemoryCollections`, in the port's shape, in order. */
export const fathersCorpus: readonly Passage[] = inMemoryCollections.flatMap(
  (collection) =>
    collection.passages.map((passage) => passageOf(collection.id, passage)),
);
