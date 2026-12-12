// Fails when any `uses:` under .github is not pinned to a full commit SHA.
//
// A tag like `actions/checkout@v7` can be moved to other code at any time,
// and GitHub's "require actions to be pinned to a full-length commit SHA"
// setting fails CI on one. This catches it locally, through `code-check`,
// before a push. A local action (`./...` or the self-repository form `$/...`)
// comes from this repo, so it passes; everything else needs a 40-character
// SHA after its last `@`.
//
// It reads lines, not YAML: it sees block-style `uses:` keys (`uses: x` or
// `- uses: x`), the form every workflow here uses. Flow mappings such as
// `{ uses: x }` are not seen; GitHub's own pinning setting still catches them.
//
// Usage: node .github/scripts/check-action-pins.mjs [dir]   (default .github)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

const pinnedRef = /^[0-9a-f]{40}$/u;
const usesLine = /^\s*(?:-\s+)?uses:\s*(?<value>.*)$/u;
const fullLineComment = /^\s*#/u;
const trailingComment = /\s+#.*$/u;
const quoted = /^(?<quote>["'])(?<inner>.*)\k<quote>$/u;
const yamlFile = /\.ya?ml$/u;
const lineBreak = /\r?\n/u;
const localPrefixes = ["./", "$/"];

/** Every YAML file under `root`, sorted, or none when `root` is missing. */
const yamlFilesUnder = (root) => {
  try {
    return (
      readdirSync(root, { recursive: true, withFileTypes: true })
        // A symlink is read through, so a linked workflow is still checked.
        .filter(
          (entry) =>
            (entry.isFile() || entry.isSymbolicLink()) &&
            yamlFile.test(entry.name),
        )
        .map((entry) => join(entry.parentPath, entry.name))
        .sort()
    );
  } catch {
    return [];
  }
};

/**
 * The `uses:` value on a line, without quotes or a trailing comment, or null
 * when the line has none.
 */
const usesValue = (line) => {
  if (fullLineComment.test(line)) {
    return null;
  }
  const match = usesLine.exec(line);
  if (match === null) {
    return null;
  }
  const value = match.groups.value.replace(trailingComment, "").trim();
  return quoted.exec(value)?.groups.inner ?? value;
};

const isPinned = (value) =>
  localPrefixes.some((prefix) => value.startsWith(prefix)) ||
  pinnedRef.test(value.slice(value.lastIndexOf("@") + 1));

const dir = process.argv[2] ?? ".github";
const files = yamlFilesUnder(dir);
if (files.length === 0) {
  process.stderr.write(`No workflow files found under ${dir}.\n`);
  process.exit(1);
}

const problems = files.flatMap((path) =>
  readFileSync(path, "utf8")
    .split(lineBreak)
    .flatMap((line, index) => {
      const value = usesValue(line);
      return value === null || isPinned(value)
        ? []
        : [
            `${path}:${index + 1}: "${value}" is not pinned to a full commit SHA`,
          ];
    }),
);

if (problems.length > 0) {
  process.stderr.write(`${problems.join("\n")}\n`);
  process.stderr.write(
    `${problems.length} action reference(s) not pinned to a commit SHA.\n`,
  );
  process.exit(1);
}
