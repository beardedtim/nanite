// Fails when the code's suppression comments differ from the list in .github/suppressions.txt.
//
// A suppression turns a check off for some code: a Biome ignore comment (the plain, `-start`
// and `-all` forms; an `-end` only closes a `-start`) or a TypeScript `@ts-expect-error`,
// `@ts-ignore` or `@ts-nocheck`. Each one is the easiest way past a failing check, so each must
// be listed, and the list is in .github/, which CODEOWNERS guards: a new suppression merges only
// with the owner's review. Entries count suppressions per file and rule, not per line, so moving
// code does not touch the list.
//
// It fails both ways: on a suppression the list does not cover, and on a list entry that the code
// no longer needs, so the list only shrinks when the code does.
//
// It reads the source files git tracks or would add (untracked, not ignored), so a new file is
// checked before it is staged.
//
// Usage: node .github/scripts/check-suppressions.mjs
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import process from "node:process";

const LIST = ".github/suppressions.txt";
const SOURCE = /\.[cm]?[jt]sx?$/u;
// A directive must open a comment (`//`, `/*` or JSX's `{/*`), so prose that only mentions one,
// like this file's header, does not count.
const BIOME = /(?:\/\/|\/\*)\s*biome-ignore(?:-start|-all)?\s+(?<rule>[^\s:*]+)/gu;
const TYPESCRIPT = /(?:\/\/|\/\*)\s*(?<rule>@ts-(?:expect-error|ignore|nocheck))\b/gu;
const lineBreak = /\r?\n/u;
const comment = /#.*$/u;
const spaces = /\s+/u;

/** `path rule` → count, for every suppression in the source files. */
const found = () => {
  const files = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter((path) => SOURCE.test(path) && existsSync(path));
  const counts = new Map();
  for (const path of files) {
    const text = readFileSync(path, "utf8");
    for (const pattern of [BIOME, TYPESCRIPT]) {
      for (const match of text.matchAll(pattern)) {
        const key = `${path} ${match.groups.rule}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  return counts;
};

/** `path rule` → count, from the list. A line is `<path> <rule> [count]`; count defaults to 1. */
const listed = () => {
  const counts = new Map();
  const problems = [];
  const lines = readFileSync(LIST, "utf8").split(lineBreak);
  for (const [index, raw] of lines.entries()) {
    const line = raw.replace(comment, "").trim();
    const [path, rule, count = "1", ...extra] = line.split(spaces);
    const parsed = Number(count);
    const wellFormed =
      rule !== undefined &&
      extra.length === 0 &&
      Number.isInteger(parsed) &&
      parsed >= 1;
    if (wellFormed) {
      counts.set(`${path} ${rule}`, parsed);
    } else if (line !== "") {
      problems.push(
        `${LIST}:${index + 1}: expected "<path> <rule> [count]", got "${raw}"`,
      );
    }
  }
  return { counts, problems };
};

const inCode = found();
const { counts: inList, problems } = listed();

for (const [key, count] of inCode) {
  const allowed = inList.get(key) ?? 0;
  if (count > allowed) {
    problems.push(
      `${key}: ${count} in the code, ${allowed} listed. Fix the code so it passes the check.`,
    );
  }
}
for (const [key, allowed] of inList) {
  const count = inCode.get(key) ?? 0;
  if (count < allowed) {
    problems.push(
      `${key}: ${allowed} listed, ${count} in the code. Lower or remove the entry in ${LIST}.`,
    );
  }
}

if (problems.length > 0) {
  process.stderr.write(`${problems.join("\n")}\n`);
  process.stderr.write(
    `${problems.length} suppression problem(s). A suppression the code truly needs is added to ${LIST}, which needs the owner's review.\n`,
  );
  process.exit(1);
}
