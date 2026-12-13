// Path matching for areas.json globs and CODEOWNERS patterns. No dependencies.

const TOKENS = /\*\*\/|\*\*|\*|\?|[^*?]+/gu;
const SPECIAL = /[.+^${}()|[\]\\]/gu;
const WILDCARDS = new Map([
  // `**/` is zero or more folders, so `**/package.json` also matches the root one.
  ["**/", "(?:.*/)?"],
  ["**", ".*"],
  ["*", "[^/]*"],
  ["?", "[^/]"],
]);
const LINE = /\r?\n/u;
const COMMENT = /#.*$/u;
const SPACES = /\s+/u;

/** A glob over repo-relative paths: `*` stays inside one folder, `**` crosses folders. */
const globToRegExp = (glob) =>
  new RegExp(
    `^${glob.replace(TOKENS, (token) => WILDCARDS.get(token) ?? token.replace(SPECIAL, "\\$&"))}$`,
    "u",
  );

/** True when `path` matches any of `globs`. */
const matchesAny = (globs, path) =>
  globs.some((glob) => globToRegExp(glob).test(path));

/**
 * A CODEOWNERS pattern, read the way gitignore reads it: a pattern with no slash but a trailing
 * one matches at any depth, a leading or inner slash anchors it to the root, and a trailing slash
 * means everything under that folder.
 */
const ownersPattern = (pattern) => {
  const folder = pattern.endsWith("/");
  const trimmed = folder ? pattern.slice(0, -1) : pattern;
  const anchored = trimmed.includes("/");
  const body = trimmed.startsWith("/") ? trimmed.slice(1) : trimmed;
  const prefix = anchored ? "" : "**/";
  const itself = globToRegExp(`${prefix}${body}`);
  const below = globToRegExp(`${prefix}${body}/**`);
  return (path) => (!folder && itself.test(path)) || below.test(path);
};

/** The rules in a CODEOWNERS file, in file order. */
const parseCodeowners = (text) =>
  text
    .split(LINE)
    .map((line) => line.replace(COMMENT, "").trim())
    .filter((line) => line !== "")
    .map((line) => {
      const [pattern, ...owners] = line.split(SPACES);
      return { owners, pattern, test: ownersPattern(pattern) };
    });

/** The owners of `path`: the last matching rule wins, as on GitHub. */
const ownersOf = (rules, path) =>
  rules.findLast((rule) => rule.test(path))?.owners ?? [];

export { globToRegExp, matchesAny, ownersOf, parseCodeowners };
