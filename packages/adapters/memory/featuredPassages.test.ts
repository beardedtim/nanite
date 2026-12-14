import { describe, expect, it } from "vitest";
import { createFeaturedPassages } from "./featuredPassages";
import { fathersCorpus } from "./fathersCorpus";

/** Just under 1, the most `random` may give. */
const lastSlot = 0.999;

/** The featured IDs, in the order the plan lists them. */
const featuredIds = [
  "tertullian-blood-is-seed",
  "athanasius-made-man",
  "ephrem-day-in-december",
  "basil-study-of-scripture",
  "clement-rome-love-unites",
  "augustine-too-late",
  "irenaeus-living-man",
  "jerome-paul-the-palm",
];

describe("createFeaturedPassages", () => {
  it("features the first Passage when random gives 0", () => {
    const featured = createFeaturedPassages({ random: () => 0 });

    expect(featured.pick().id).toBe("tertullian-blood-is-seed");
  });

  it("features the last Passage when random gives just under 1", () => {
    const featured = createFeaturedPassages({ random: () => lastSlot });

    expect(featured.pick().id).toBe("jerome-paul-the-palm");
  });

  it("gives each of the eight featured Passages, in order, one per slot", () => {
    const picked = featuredIds.map(
      (_, slot) =>
        createFeaturedPassages({
          random: () => slot / featuredIds.length,
        }).pick().id,
    );

    expect(picked).toEqual(featuredIds);
  });

  it("returns the corpus's own Passages, unchanged", () => {
    featuredIds.forEach((id, slot) => {
      const picked = createFeaturedPassages({
        random: () => slot / featuredIds.length,
      }).pick();

      expect(picked).toBe(fathersCorpus.find((passage) => passage.id === id));
    });
  });
});
