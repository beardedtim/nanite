import type { FeaturedPassages, Passage } from "@nanite/use-cases";
import { fathersCorpus } from "./fathersCorpus";

/**
 * The corpus Passages Home may feature, in order. Hand-picked: short enough
 * that Home's opening never becomes a wall of text, well-known lines, and
 * every era and the Desert Fathers represented.
 */
const featuredIds = [
  "tertullian-blood-is-seed",
  "athanasius-made-man",
  "ephrem-day-in-december",
  "basil-study-of-scripture",
  "clement-rome-love-unites",
  "augustine-too-late",
  "irenaeus-living-man",
  "jerome-paul-the-palm",
] as const;

/** The featured Passages, resolved against the corpus once. */
function featuredPassages(): readonly Passage[] {
  return featuredIds.map((id) => {
    const passage = fathersCorpus.find((candidate) => candidate.ref.id === id);
    if (passage === undefined) {
      // biome-ignore lint/plugin/no-adapter-throw: the featured IDs and the corpus are both our own data, so a missing one is a bug in them, not a failure the world can cause.
      throw new Error(`Featured Passage "${id}" is not in the corpus.`);
    }
    return passage;
  });
}

export interface FeaturedPassagesOptions {
  /** A number in [0, 1); defaults to Math.random. */
  readonly random?: () => number;
}

/**
 * Chooses Home's featured passage at random from a short hardcoded list of
 * corpus Passages, which it returns unchanged. Pass `random` to fix the
 * choice: `() => 0` gives the first, `() => 0.999` the last.
 */
export function createFeaturedPassages({
  random = Math.random,
}: FeaturedPassagesOptions = {}): FeaturedPassages {
  const passages = featuredPassages();
  return {
    pick: () => {
      const index = Math.floor(random() * passages.length);
      // `random` is in [0, 1), so `index` is always in range.
      return passages[index] as Passage;
    },
  };
}
