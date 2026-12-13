// What the change touched, from git: each file added, modified or deleted, the area it belongs
// to, the ring collect proposes for it and why, and the dependencies it added or changed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { matchesAny, ownersOf, parseCodeowners } from "./match.mjs";

const STATUS = new Map([
  ["A", "added"],
  ["D", "deleted"],
  ["M", "modified"],
  ["T", "modified"],
]);
const BARREL = /(?:^|\/)index\.[cm]?[jt]sx?$/u;
// Whole export statements, which may span lines: `export { a, b } from "./x";`.
const EXPORT_STATEMENT = /export\s[^;]*;/gu;
const LINE = /\r?\n/u;
const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];
// A catalog entry in pnpm-workspace.yaml: `  name: version` or `  "@scope/name": version`.
const CATALOG_LINE =
  /^(?<sign>[+-])\s+"?(?<name>@?[\w.-]+(?:\/[\w.-]+)?)"?:\s*(?<version>\S+)\s*$/u;
const BY_TRAILER = /^By:\s*(?<who>.+)$/gmu;
const RECORD = "\u001e";
// Author, a NUL, the message, then a record separator: git spells those bytes %x00 and %x1e.
const LOG_FORMAT = ["%an", "%x00", "%B", "%x1e"].join("");
// 64 MiB: a big diff must not overflow the default 1 MiB.
const MAX_OUTPUT = 67_108_864;
const FRAME_RING = 3;
const byName = (left, right) => left.localeCompare(right);
const FIELD = "\u0000";

const git = (root, args) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: MAX_OUTPUT,
  });

/** `git show <commit>:<path>` parsed as JSON, or an empty object when the file is not there. */
const jsonAt = (root, commit, path) => {
  try {
    return JSON.parse(git(root, ["show", `${commit}:${path}`]));
  } catch {
    return {};
  }
};

const nameStatus = (root, range) => {
  const parts = git(root, [
    "diff",
    "--name-status",
    "--no-renames",
    "-z",
    range,
  ]).split(FIELD);
  const files = [];
  for (let index = 0; index + 1 < parts.length; index += 2) {
    files.push({
      path: parts[index + 1],
      status: STATUS.get(parts[index][0]) ?? "modified",
    });
  }
  return files;
};

const lineCounts = (root, range) => {
  const counts = new Map();
  for (const line of git(root, [
    "diff",
    "--numstat",
    "--no-renames",
    range,
  ]).split(LINE)) {
    const [added, removed, path] = line.split("\t");
    if (path !== undefined) {
      counts.set(path, {
        added: Number(added) || 0,
        removed: Number(removed) || 0,
      });
    }
  }
  return counts;
};

/** True when every line the change adds to `path` is an export and it removes none. */
const onlyAddsExports = (root, range, path) => {
  const body = git(root, ["diff", "-U0", range, "--", path])
    .split(LINE)
    .filter((line) => !(line.startsWith("+++") || line.startsWith("---")));
  const added = body
    .filter((line) => line.startsWith("+"))
    .map((line) => line.slice(1))
    .join("\n");
  const removed = body.filter((line) => line.startsWith("-"));
  return (
    added.trim() !== "" &&
    removed.length === 0 &&
    added.replace(EXPORT_STATEMENT, "").trim() === ""
  );
};

/** The ring collect proposes, and why, in the words the page shows. */
const propose = ({ area, file, isOutside, owners, root, range }) => {
  if (isOutside) {
    return {
      ring: 4,
      why: "A dependency file: it decides what code gets installed.",
    };
  }
  if (owners.length > 0) {
    return {
      ring: 4,
      why: `A protected file: changes need ${owners.join(", ")} to approve.`,
    };
  }
  if (file.status === "added") {
    return { ring: 1, why: "A new file." };
  }
  if (
    file.status === "modified" &&
    BARREL.test(file.path) &&
    onlyAddsExports(root, range, file.path)
  ) {
    return {
      ring: 1,
      why: "An entry file that only adds exports for the new code.",
    };
  }
  if (area === null) {
    return {
      ring: 2,
      why: "An edited file in no area of areas.json. Add a glob for it.",
    };
  }
  return {
    ring: area.ring,
    why:
      area.ring === FRAME_RING
        ? "An edited file in the frame every screen shares."
        : "An edited file in an area existing features use.",
  };
};

/** One row per dependency whose version differs between `before` and `after`. */
const fieldChanges = (file, field, before, after) =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((name) => before[name] !== after[name])
    .map((name) => {
      const from = before[name] ?? null;
      const to = after[name] ?? null;
      const change = from === null ? "added" : "changed";
      return {
        change: to === null ? "removed" : change,
        field,
        file,
        from,
        name,
        to,
      };
    });

const packageChanges = (root, mergeBase, head, path) => {
  const before = jsonAt(root, mergeBase, path);
  const after = jsonAt(root, head, path);
  return DEPENDENCY_FIELDS.flatMap((field) =>
    fieldChanges(path, field, before[field] ?? {}, after[field] ?? {}),
  );
};

/** Catalog entries added or removed in pnpm-workspace.yaml; a new version shows as both. */
const catalogChanges = (root, mergeBase, head) =>
  git(root, [
    "diff",
    "-U0",
    `${mergeBase}..${head}`,
    "--",
    "pnpm-workspace.yaml",
  ])
    .split(LINE)
    .map((line) => line.match(CATALOG_LINE)?.groups)
    .filter((groups) => groups !== undefined)
    .map(({ name, sign, version }) => ({
      change: sign === "+" ? "added" : "removed",
      field: "catalog",
      file: "pnpm-workspace.yaml",
      from: sign === "-" ? version : null,
      name,
      to: sign === "+" ? version : null,
    }));

const dependencyChanges = (root, mergeBase, head, files) => [
  ...files
    .filter((file) => file.path.endsWith("package.json"))
    .flatMap((file) => packageChanges(root, mergeBase, head, file.path)),
  ...(files.some((file) => file.path === "pnpm-workspace.yaml")
    ? catalogChanges(root, mergeBase, head)
    : []),
];

const people = (root, mergeBase, head) => {
  const authors = new Set();
  const signedBy = new Set();
  for (const record of git(root, [
    "log",
    `--format=${LOG_FORMAT}`,
    `${mergeBase}..${head}`,
  ]).split(RECORD)) {
    const [author, body = ""] = record.trim().split(FIELD);
    if (author !== undefined && author !== "") {
      authors.add(author);
    }
    for (const match of body.matchAll(BY_TRAILER)) {
      signedBy.add(match.groups.who.trim());
    }
  }
  return {
    authors: [...authors].sort(byName),
    signedBy: [...signedBy].sort(byName),
  };
};

/** Everything git says about the change from `base` to `head`, mapped onto `config`'s areas. */
const readChanges = ({ base, config, head, root }) => {
  const range = `${base}...${head}`;
  const mergeBase = git(root, ["merge-base", base, head]).trim();
  const codeownersPath = join(root, config.codeowners ?? ".github/CODEOWNERS");
  const rules = existsSync(codeownersPath)
    ? parseCodeowners(readFileSync(codeownersPath, "utf8"))
    : [];
  const counts = lineCounts(root, range);
  const touched = nameStatus(root, range).filter(
    (file) => !matchesAny(config.ignore ?? [], file.path),
  );
  const files = touched.map((file) => {
    const area =
      config.areas.find((candidate) =>
        matchesAny(candidate.globs, file.path),
      ) ?? null;
    const owners = ownersOf(rules, file.path);
    const isOutside = matchesAny(config.outside ?? [], file.path);
    return {
      ...file,
      ...(counts.get(file.path) ?? { added: 0, removed: 0 }),
      area: area?.name ?? null,
      owners,
      ...propose({ area, file, isOutside, owners, range, root }),
    };
  });
  const touchedAreas = new Set(files.map((file) => file.area));
  return {
    dependencies: dependencyChanges(root, mergeBase, head, touched),
    files,
    mergeBase,
    people: people(root, mergeBase, head),
    unmatched: files
      .filter((file) => file.area === null)
      .map((file) => file.path),
    untouched: config.areas
      .map((area) => area.name)
      .filter((name) => !touchedAreas.has(name)),
  };
};

export { readChanges };
