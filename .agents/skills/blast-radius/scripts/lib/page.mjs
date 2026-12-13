// Builds the data the page shows from facts.json and a checked report.json. Every number on the
// page comes from facts.json; report.json only places files in rings and says, in words, what each
// ring means and what proof backs it.
import { placeFiles } from "./report.mjs";

const RINGS = [
  { id: 1, kicker: "Ring 1 · new code", name: "New code" },
  { id: 2, kicker: "Ring 2 · existing feature", name: "Existing features" },
  { id: 3, kicker: "Ring 3 · every screen", name: "Every screen" },
  { id: 4, kicker: "Ring 4 · outside the code", name: "Outside the code" },
];
const GAPS = new Set(["Not checked", "Needs you"]);
const FIRST_EDITED_RING = 2;

/**
 * The panel to open first: the outermost edited ring (2 to 4) with a Not checked row, else the
 * outermost ring with any gap, else the outermost ring with files.
 */
const defaultRing = (rings) => {
  const filled = rings.filter((ring) => ring.files > 0).toReversed();
  return (
    filled.find(
      (ring) =>
        ring.id >= FIRST_EDITED_RING &&
        ring.claims.some((claim) => claim.status === "Not checked"),
    ) ??
    filled.find((ring) =>
      ring.claims.some((claim) => GAPS.has(claim.status)),
    ) ??
    filled[0] ??
    RINGS[0]
  ).id;
};

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** "Reaches 4 rings · 2 need a look from you". */
const headline = (rings) => {
  const reach = rings.filter((ring) => ring.files > 0).length;
  const look = rings.filter((ring) =>
    ring.claims.some((claim) => GAPS.has(claim.status)),
  ).length;
  const reaches = `Reaches ${plural(reach, "ring", "rings")}`;
  if (look === 0) {
    return `${reaches} · nothing needs a look from you`;
  }
  return `${reaches} · ${look} ${look === 1 ? "needs" : "need"} a look from you`;
};

const passedIn = (check) =>
  check.tests.reduce((sum, suite) => sum + suite.passed, 0);
const failedIn = (check) =>
  check.tests.reduce((sum, suite) => sum + suite.failed, 0);

const exitStatus = (check) => {
  if (check.exit === null) {
    return "Not recorded";
  }
  return check.exit === 0 && failedIn(check) === 0 ? "Passed" : "Failed";
};

const exitWords = (check) => {
  if (check.exit === null) {
    return "left no exit code in its log";
  }
  return `${check.exit === 0 ? "passed" : "failed"}, exit code ${check.exit}`;
};

const testWords = (check) =>
  check.tests.length === 0
    ? "no test counts in its log"
    : `${plural(passedIn(check), "test", "tests")} passing${failedIn(check) > 0 ? `, ${failedIn(check)} failing` : ""}`;

const pieceRow = (evidence, piece) => {
  const logs = evidence.checks.filter((check) =>
    check.path.startsWith(`${piece.name}/`),
  );
  const ended = piece.approved ? "approved in the end" : "not approved";
  const checks =
    logs.length === 0
      ? "No check log."
      : `Its checks: ${logs.map((check) => `${check.path.slice(piece.name.length + 1)} ${exitWords(check)}`).join("; ")}.`;
  const allPassed =
    logs.length > 0 && logs.every((check) => exitStatus(check) === "Passed");
  return {
    evidence: logs.map((check) => check.path),
    status: piece.approved && allPassed ? "Passed" : "Not recorded",
    text: `${piece.name}: ${plural(piece.reviews, "review", "reviews")}, ${piece.sentBack} sent back, ${ended}. ${checks}`,
  };
};

const checkRows = (evidence) => {
  const byPath = new Map(evidence.checks.map((check) => [check.path, check]));
  const rows = [];
  const final = byPath.get(evidence.final);
  rows.push(
    final === undefined
      ? {
          evidence: [],
          status: "Not recorded",
          text: "No log of a final full check was found.",
        }
      : {
          evidence: [final.path],
          status: exitStatus(final),
          text: `The final full check ${exitWords(final)}, with ${testWords(final)}.`,
        },
  );
  const baseline = byPath.get(evidence.baseline);
  if (baseline !== undefined) {
    rows.push({
      evidence: [baseline.path],
      status: exitStatus(baseline),
      text: `Before the change, the full check ${exitWords(baseline)}, with ${testWords(baseline)}.`,
    });
  }
  const { work } = evidence;
  if (work.pieces.length > 0) {
    const ending = work.allApproved
      ? "every piece was approved in the end"
      : "not every piece was approved";
    rows.push({
      evidence: [],
      status: work.allApproved ? "Passed" : "Failed",
      text: `${plural(work.pieces.length, "piece", "pieces")} of work, ${plural(work.reviews, "review", "reviews")}, ${work.sentBack} sent back; ${ending}.`,
    });
  }
  // The records are listed, not counted: their formats differ too much to count bugs honestly.
  const records = evidence.redTests.length;
  rows.push({
    evidence: evidence.redTests.map((record) => record.path),
    status: records > 0 ? "Recorded" : "Not recorded",
    text:
      records > 0
        ? `${plural(records, "file records", "files record")} tests seen failing on purpose. Open them to see what was broken and which test caught it.`
        : "No record of tests seen failing on purpose.",
  });
  return [...rows, ...work.pieces.map((piece) => pieceRow(evidence, piece))];
};

const areasOf = (files) => {
  const areas = new Map();
  for (const file of files) {
    const name = file.area ?? "In no area";
    areas.set(name, [...(areas.get(name) ?? []), file]);
  }
  return [...areas].map(([name, own]) => ({
    files: own.map(({ moved, path, status, why }) => ({
      moved,
      path,
      status,
      why,
    })),
    name,
  }));
};

const signoff = (facts, report) => {
  const { authors, signedBy } = facts.people;
  const owners = [...new Set(facts.files.flatMap((file) => file.owners))];
  return {
    builtBy: [...authors, ...signedBy].join(", ") || "Not recorded",
    checkedBy: report.checkedBy,
    owner:
      owners.length > 0
        ? owners.join(", ")
        : "No protected files changed, so no owner must approve",
  };
};

/** The data the template renders. Call only once checkReport returns no errors. */
const buildPage = (facts, report) => {
  const placed = placeFiles(facts, report);
  const written = new Map(report.rings.map((ring) => [ring.ring, ring]));
  const rings = RINGS.map((ring) => {
    const files = placed.filter((file) => file.ring === ring.id);
    const words = written.get(ring.id);
    return {
      ...ring,
      areas: areasOf(files),
      check: words?.check ?? null,
      claims: report.claims.filter((claim) => claim.ring === ring.id),
      dependencies: ring.id === RINGS.at(-1).id ? facts.dependencies : [],
      files: files.length,
      ifWrong: words?.ifWrong ?? null,
      screenshots: words?.screenshots ?? [],
      summary: words?.summary ?? null,
    };
  });
  const people = signoff(facts, report);
  return {
    attacks: {
      entries: report.attacks ?? [],
      run: facts.evidence.attacks.length > 0,
    },
    branch: facts.change.branch,
    builtBy: people.builtBy,
    checks: checkRows(facts.evidence),
    claims: report.claims,
    defaultRing: defaultRing(rings),
    evidence: facts.change.evidence,
    headline: headline(rings),
    notCovered: facts.evidence.notCovered,
    rings,
    signoff: people,
    title: report.title,
    untouched: facts.untouched,
    verdict: facts.evidence.report.verdict,
  };
};

export { buildPage, defaultRing, headline };
