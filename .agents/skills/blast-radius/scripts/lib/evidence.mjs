// Reads a change's evidence folder: the files kept loose, plus the ones packed in evidence.tar.xz,
// which is extracted into a temporary folder and removed afterwards. Facts only: nothing here
// judges what the evidence means.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";

const ARCHIVE = "evidence.tar.xz";
const STEPS = "MANUAL_TEST_STEPS.md";
// What blast-radius itself writes, so a report never cites itself as proof.
const OWN_OUTPUT = new Set(["facts.json", "report.json", "blast-radius.html"]);
const IMAGE = /\.(?:png|jpe?g|gif|webp|svg|avif)$/iu;
const VIDEO = /\.(?:webm|mp4|mov|cast)$/iu;
const LOG = /\.log$/iu;
const CHECK_LOG = /(?:code-check|check|baseline|final)[^/]*\.log$/iu;
const REVIEW = /(?:^|\/)REVIEW-(?<round>\d+)\.md$/u;
const VERDICT = /VERDICT:\s*(?<verdict>APPROVE|CHANGES REQUESTED)/u;
const EXIT = /\bexit(?:\s+code)?[=:]\s*(?<code>\d+)/giu;
const TESTS =
  /^(?:(?<suite>\S+) test:)?\s+Tests\s+(?:(?<failed>\d+) failed \| )?(?:(?<passed>\d+) passed)?.*\((?<total>\d+)\)\s*$/gmu;
const HEADING = /^#{1,6}\s/u;
const NOT_COVERED = /^##\s+Not covered\s*$/imu;
const ITEM = /^[-*]\s+/u;
const REPORT_VERDICT =
  /^\*\*(?<verdict>Done, with gaps|Done|Not done)\.?\*\*/mu;
const TITLE = /^#\s+(?<title>.+)$/mu;
const LINE = /\r?\n/u;
const BOLD = /\*\*/gu;
const ATTACK = /attack/iu;
const FINAL = /final/iu;
const BASELINE = /baseline/iu;
const ORCHESTRATOR = /orchestrator/iu;

/** Every file under `root`, as sorted paths relative to it with forward slashes. */
const walk = (root) =>
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      posix.join(
        ...join(entry.parentPath, entry.name)
          .slice(root.length + 1)
          .split("\\"),
      ),
    )
    .sort();

const folderOf = (path) =>
  path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : ".";

/** Natural order, so step-10 sorts after step-9. */
const natural = (left, right) =>
  left.localeCompare(right, "en", { numeric: true });

const readLog = (path, text) => {
  const exits = [...text.matchAll(EXIT)];
  const tests = [...text.matchAll(TESTS)].map((match) => ({
    failed: Number(match.groups.failed ?? 0),
    passed: Number(match.groups.passed ?? 0),
    suite: match.groups.suite ?? null,
    total: Number(match.groups.total),
  }));
  return {
    exit: exits.length > 0 ? Number(exits.at(-1).groups.code) : null,
    path,
    tests,
  };
};

/** The log that shows the final state: a top-level final or check log, else the last piece's. */
const pickFinal = (checks) => {
  const top = checks.filter((check) => !check.path.includes("/"));
  const named = top.filter((check) => FINAL.test(check.path));
  if (named.length > 0) {
    return named.at(-1).path;
  }
  const topChecks = top.filter((check) => !BASELINE.test(check.path));
  if (topChecks.length > 0) {
    return topChecks.at(-1).path;
  }
  const nested = checks.filter((check) => check.path.includes("/"));
  const lastFolder = nested
    .map((check) => folderOf(check.path))
    .sort(natural)
    .at(-1);
  const inLast = nested.filter((check) => folderOf(check.path) === lastFolder);
  return (
    inLast.find((check) => ORCHESTRATOR.test(check.path))?.path ??
    inLast.at(-1)?.path ??
    null
  );
};

const readReviews = (files, read) => {
  const reviews = files
    .filter((path) => REVIEW.test(path))
    .map((path) => ({
      path,
      piece: folderOf(path),
      round: Number(path.match(REVIEW).groups.round),
      verdict: read(path).match(VERDICT)?.groups.verdict ?? null,
    }))
    .sort(
      (left, right) =>
        natural(left.piece, right.piece) || left.round - right.round,
    );
  const pieceNames = [
    ...new Set([
      ...reviews.map((review) => review.piece),
      ...files.filter((path) => path.endsWith("/SUMMARY.md")).map(folderOf),
    ]),
  ]
    .filter((piece) => piece !== ".")
    .sort(natural);
  const pieces = pieceNames.map((piece) => {
    const own = reviews.filter((review) => review.piece === piece);
    return {
      approved: own.at(-1)?.verdict === "APPROVE",
      name: piece,
      reviews: own.length,
      sentBack: own.filter((review) => review.verdict === "CHANGES REQUESTED")
        .length,
    };
  });
  return {
    allApproved: pieces.length > 0 && pieces.every((piece) => piece.approved),
    pieces,
    reviews: reviews.length,
    sentBack: reviews.filter((review) => review.verdict === "CHANGES REQUESTED")
      .length,
  };
};

/** The top-level items of the "Not covered" section, each joined onto one line. */
const readNotCovered = (text) => {
  const start = text.search(NOT_COVERED);
  if (start === -1) {
    return [];
  }
  const lines = text.slice(start).split(LINE).slice(1);
  const end = lines.findIndex((line) => HEADING.test(line));
  const items = [];
  for (const line of end === -1 ? lines : lines.slice(0, end)) {
    if (ITEM.test(line)) {
      items.push(line.replace(ITEM, "").trim());
    } else if (line.trim() !== "" && items.length > 0) {
      items[items.length - 1] = `${items.at(-1)} ${line.trim()}`;
    }
  }
  return items.map((item) => item.replace(BOLD, ""));
};

const readReport = (text) =>
  text === null
    ? { path: null, title: null, verdict: null }
    : {
        path: "REPORT.md",
        title: text.match(TITLE)?.groups.title.trim() ?? null,
        verdict: text.match(REPORT_VERDICT)?.groups.verdict ?? null,
      };

const describe = (files, read) => {
  const checks = files
    .filter((path) => LOG.test(path) && CHECK_LOG.test(path))
    .sort(natural)
    .map((path) => readLog(path, read(path)));
  const redTests = files
    .filter((path) => path.endsWith("red-tests.md"))
    .sort(natural)
    .map((path) => ({ path }));
  const steps = files.includes(STEPS) ? read(STEPS) : "";
  return {
    attacks: files.filter((path) => ATTACK.test(path)),
    baseline: checks.find((check) => BASELINE.test(check.path))?.path ?? null,
    checks,
    final: pickFinal(checks),
    notCovered: readNotCovered(steps),
    redTests,
    report: readReport(files.includes("REPORT.md") ? read("REPORT.md") : null),
    work: readReviews(files, read),
  };
};

/**
 * Facts from the evidence folder at `folder`. Visual files must be loose to be shown on the page,
 * so screenshots and videos come from the loose files only.
 */
const readEvidence = (folder) => {
  if (!existsSync(folder)) {
    throw new Error(`no evidence folder at ${folder}`);
  }
  const loose = walk(folder).filter(
    (path) => path !== ARCHIVE && !OWN_OUTPUT.has(path),
  );
  const scratch = mkdtempSync(join(tmpdir(), "blast-radius-"));
  try {
    if (existsSync(join(folder, ARCHIVE))) {
      execFileSync("tar", ["-xJf", join(folder, ARCHIVE), "-C", scratch]);
    }
    const archived = walk(scratch);
    const where = new Map([
      ...archived.map((path) => [path, join(scratch, path)]),
      ...loose.map((path) => [path, join(folder, path)]),
    ]);
    const files = [...where.keys()]
      .filter((path) => !OWN_OUTPUT.has(path))
      .sort(natural);
    const read = (path) => readFileSync(where.get(path), "utf8");
    return {
      files,
      screenshots: loose.filter((path) => IMAGE.test(path)).sort(natural),
      videos: loose.filter((path) => VIDEO.test(path)).sort(natural),
      ...describe(files, read),
    };
  } finally {
    rmSync(scratch, { force: true, recursive: true });
  }
};

export { readEvidence };
