// Gathers the facts for a blast radius report into facts.json: what the change touched (from git)
// and what proof exists (from the evidence folder). It judges nothing; the agent does that next.
//
// Usage, from the repo root:
//   node .agents/skills/blast-radius/scripts/collect.mjs [--base main] [--head HEAD]
//     [--branch <name>] [--evidence .verification/<branch>] [--areas <areas.json>] [--out <file>]
//
// --branch defaults to the current branch, and --evidence to .verification/<branch> with slashes
// turned into `-`. --out defaults to facts.json in the evidence folder.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { readChanges } from "./lib/changes.mjs";
import { readEvidence } from "./lib/evidence.mjs";

const SKILL = dirname(dirname(fileURLToPath(import.meta.url)));
const SLASHES = /\//gu;

const { values } = parseArgs({
  options: {
    areas: { default: join(SKILL, "areas.json"), type: "string" },
    base: { default: "main", type: "string" },
    branch: { type: "string" },
    evidence: { type: "string" },
    head: { default: "HEAD", type: "string" },
    out: { type: "string" },
  },
});

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
  encoding: "utf8",
}).trim();
const branch =
  values.branch ??
  execFileSync("git", ["rev-parse", "--abbrev-ref", values.head], {
    encoding: "utf8",
  }).trim();
const evidence = resolve(
  values.evidence ?? join(root, ".verification", branch.replace(SLASHES, "-")),
);
const out = resolve(values.out ?? join(evidence, "facts.json"));
const config = JSON.parse(readFileSync(values.areas, "utf8"));

const changes = readChanges({
  base: values.base,
  config,
  head: values.head,
  root,
});
const proof = readEvidence(evidence);

const facts = {
  change: {
    base: values.base,
    branch,
    evidence: relative(root, evidence),
    head: values.head,
    mergeBase: changes.mergeBase,
  },
  dependencies: changes.dependencies,
  evidence: proof,
  files: changes.files,
  people: changes.people,
  unmatched: changes.unmatched,
  untouched: changes.untouched,
  version: 1,
};

writeFileSync(out, `${JSON.stringify(facts, null, 2)}\n`);
process.stdout.write(
  `${relative(process.cwd(), out)}: ${facts.files.length} file(s), ${facts.untouched.length} untouched area(s), ` +
    `${proof.files.length} evidence file(s)\n`,
);
if (facts.unmatched.length > 0) {
  process.stdout.write(
    `In no area of areas.json (add a glob for each):\n${facts.unmatched.map((path) => `  ${path}\n`).join("")}`,
  );
}
