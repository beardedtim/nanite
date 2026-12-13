// Fails when a block of code appears in three or more places outside tests.
//
// jscpd (configured by .jscpd.json) reports clones in pairs, and not every pair: with three copies
// it may report A-B and A-C but not B-C. This joins the pairs into blocks. Two fragments are the same
// block when a pair links them, or when they sit in the same file and overlap by at least half of the
// shorter one, as when one copy contains a smaller block that is already shared elsewhere. One copy
// (two places) passes; a third place fails, because that is when the code should be extracted.
//
// Usage: node .github/scripts/check-dupes.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import process from "node:process";

const MAX_PLACES = 2;
const SAME_BLOCK_OVERLAP = 0.5;
const ROOTS = ["apps", "packages", "services"];

/** Every clone pair jscpd finds, with paths relative to the repo root. */
const clonePairs = () => {
  const out = mkdtempSync(join(tmpdir(), "check-dupes-"));
  try {
    const run = spawnSync(
      "jscpd",
      ["--reporters", "json", "--output", out, "--absolute", ...ROOTS],
      { encoding: "utf8" },
    );
    if (run.status !== 0) {
      process.stderr.write(`jscpd failed:\n${run.stdout}${run.stderr}`);
      process.exit(1);
    }
    const report = JSON.parse(
      readFileSync(join(out, "jscpd-report.json"), "utf8"),
    );
    const fragment = ({ name, start, end }) => ({
      file: relative(process.cwd(), name),
      start,
      end,
    });
    return report.duplicates.map((pair) => [
      fragment(pair.firstFile),
      fragment(pair.secondFile),
    ]);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
};

/** Union-find over fragment indexes. */
const unionFind = (size) => {
  const parent = Array.from({ length: size }, (_, index) => index);
  const find = (index) => {
    let root = index;
    while (parent[root] !== root) {
      root = parent[root];
    }
    return root;
  };
  const union = (a, b) => {
    parent[find(a)] = find(b);
  };
  return { find, union };
};

const sameBlock = (a, b) => {
  if (a.file !== b.file) {
    return false;
  }
  const overlap = Math.min(a.end, b.end) - Math.max(a.start, b.start) + 1;
  const shorter = Math.min(a.end - a.start, b.end - b.start) + 1;
  return overlap >= shorter * SAME_BLOCK_OVERLAP;
};

/** A block's places: its fragments, with overlapping ones in a file merged. */
const placesOf = (block) => {
  const sorted = block.toSorted(
    (a, b) => a.file.localeCompare(b.file) || a.start - b.start,
  );
  const places = [];
  for (const { file, start, end } of sorted) {
    const last = places.at(-1);
    if (last?.file === file && start <= last.end) {
      last.end = Math.max(last.end, end);
    } else {
      places.push({ file, start, end });
    }
  }
  return places;
};

const fragments = clonePairs().flat();
const { find, union } = unionFind(fragments.length);
for (let index = 0; index < fragments.length; index += 2) {
  union(index, index + 1);
}
for (const [i, a] of fragments.entries()) {
  for (const [j, b] of fragments.entries()) {
    if (i < j && sameBlock(a, b)) {
      union(i, j);
    }
  }
}

const blocks = Map.groupBy(fragments, (_, index) => find(index));
const tooMany = [...blocks.values()]
  .map(placesOf)
  .filter((places) => places.length > MAX_PLACES);

if (tooMany.length > 0) {
  for (const places of tooMany) {
    process.stderr.write(
      `A block of code appears in ${places.length} places:\n${places
        .map(({ file, start, end }) => `  ${file}:${start}-${end}\n`)
        .join("")}`,
    );
  }
  process.stderr.write(
    `${tooMany.length} block(s) copied more than once. Extract each into one shared function or module and use it from every place.\n`,
  );
  process.exit(1);
}
