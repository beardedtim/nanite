import type { Passage } from "@nanite/use-cases";
import { desertFathers } from "./desertFathers";
import { fathersAfterNicaea } from "./fathersAfterNicaea";
import { fathersBeforeNicaea } from "./fathersBeforeNicaea";

/**
 * Passages from the Church Fathers and the Desert Fathers, for the in-memory
 * search. Each `text` is a short excerpt of Schaff's public-domain
 * translations (ANF, NPNF1, NPNF2) as printed, copied word for word from
 * CCEL (ccel.org), archaic forms and punctuation included; `source` names the
 * series, volume, work and chapter. The titles and summaries are our own.
 *
 * Ordered by era, so the era facet comes out in date order, and kept in three
 * files only for length.
 */
export const fathersCorpus: readonly Passage[] = [
  ...fathersBeforeNicaea,
  ...fathersAfterNicaea,
  ...desertFathers,
];
