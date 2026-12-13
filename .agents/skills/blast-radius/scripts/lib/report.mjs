// Checks the agent's report.json against the schema and against facts.json: the rules that keep
// the page honest. Every touched file lands in a ring, every proof row points at a real evidence
// file or is Not checked, and every Not covered item shows up as Not checked.
import { validate } from "./schema.mjs";

const CODE = /`/u;

/** Each touched file with the ring the report puts it in. */
const placeFiles = (facts, report) => {
  const moves = new Map(report.moves.map((move) => [move.path, move]));
  return facts.files.map((file) => {
    const move = moves.get(file.path);
    return move === undefined
      ? { ...file, moved: false }
      : {
          ...file,
          moved: move.ring !== file.ring,
          ring: move.ring,
          why: move.why,
        };
  });
};

const ringsWithFiles = (placed) => new Set(placed.map((file) => file.ring));

const textFields = (report) => [
  ["report.title", report.title],
  ["report.checkedBy", report.checkedBy],
  ...report.rings.flatMap((ring, index) => [
    [`report.rings[${index}].summary`, ring.summary],
    [`report.rings[${index}].ifWrong`, ring.ifWrong],
    [`report.rings[${index}].check`, ring.check],
    ...ring.screenshots.map((shot, at) => [
      `report.rings[${index}].screenshots[${at}].caption`,
      shot.caption,
    ]),
  ]),
  ...report.moves.map((move, index) => [
    `report.moves[${index}].why`,
    move.why,
  ]),
  ...report.claims.map((claim, index) => [
    `report.claims[${index}].text`,
    claim.text,
  ]),
  ...(report.attacks ?? []).map((attack, index) => [
    `report.attacks[${index}].text`,
    attack.text,
  ]),
];

const checkMoves = (facts, report, errors) => {
  const paths = new Set(facts.files.map((file) => file.path));
  const seen = new Set();
  for (const [index, move] of report.moves.entries()) {
    if (!paths.has(move.path)) {
      errors.push(
        `report.moves[${index}]: ${move.path} is not a file the change touched`,
      );
    }
    if (seen.has(move.path)) {
      errors.push(`report.moves[${index}]: ${move.path} is moved twice`);
    }
    seen.add(move.path);
  }
};

const checkRings = (report, filled, errors) => {
  const written = new Set();
  for (const [index, ring] of report.rings.entries()) {
    if (written.has(ring.ring)) {
      errors.push(`report.rings[${index}]: ring ${ring.ring} is written twice`);
    }
    written.add(ring.ring);
    if (!filled.has(ring.ring)) {
      errors.push(
        `report.rings[${index}]: ring ${ring.ring} has no files, so it needs no entry`,
      );
    }
  }
  for (const id of filled) {
    if (!written.has(id)) {
      errors.push(`ring ${id} has files but no entry in report.rings`);
    }
    if (!report.claims.some((claim) => claim.ring === id)) {
      errors.push(
        `ring ${id} has files but no claim: add one, as Not checked if nothing proves it`,
      );
    }
  }
};

const checkEvidence = (facts, report, errors) => {
  const files = new Set(facts.evidence.files);
  const screenshots = new Set(facts.evidence.screenshots);
  const rows = [
    ...report.claims.map((claim, index) => [`report.claims[${index}]`, claim]),
    ...(report.attacks ?? []).map((attack, index) => [
      `report.attacks[${index}]`,
      attack,
    ]),
  ];
  for (const [at, row] of rows) {
    if (row.status !== "Not checked" && row.evidence.length === 0) {
      errors.push(
        `${at}: "${row.status}" needs evidence; with none, mark it Not checked`,
      );
    }
    for (const path of row.evidence.filter(
      (candidate) => !files.has(candidate),
    )) {
      errors.push(`${at}: ${path} is not in the evidence folder`);
    }
  }
  for (const [index, ring] of report.rings.entries()) {
    for (const shot of ring.screenshots.filter(
      (candidate) => !screenshots.has(candidate.path),
    )) {
      errors.push(
        `report.rings[${index}]: screenshot ${shot.path} is not a loose image in the evidence folder`,
      );
    }
  }
  if (
    facts.evidence.attacks.length === 0 &&
    (report.attacks ?? []).length > 0
  ) {
    errors.push(
      "report.attacks: the evidence folder has no attack evidence, so the attack log must stay empty",
    );
  }
};

const checkNotCovered = (facts, report, filled, errors) => {
  for (const [index, claim] of report.claims.entries()) {
    if (!filled.has(claim.ring)) {
      errors.push(`report.claims[${index}]: ring ${claim.ring} has no files`);
    }
    if (claim.notCovered !== undefined) {
      if (claim.notCovered >= facts.evidence.notCovered.length) {
        errors.push(
          `report.claims[${index}]: no Not covered item ${claim.notCovered}`,
        );
      }
      if (claim.status !== "Not checked") {
        errors.push(
          `report.claims[${index}]: a Not covered item is Not checked, never "${claim.status}"`,
        );
      }
    }
  }
  for (const [index, item] of facts.evidence.notCovered.entries()) {
    if (!report.claims.some((claim) => claim.notCovered === index)) {
      errors.push(
        `Not covered item ${index} has no Not checked claim: "${item}"`,
      );
    }
  }
};

/** Everything wrong with `report` for `facts`, as messages; empty when it can be rendered. */
const checkReport = (schema, facts, report) => {
  const errors = validate(schema, report);
  if (errors.length > 0) {
    return errors;
  }
  const filled = ringsWithFiles(placeFiles(facts, report));
  checkMoves(facts, report, errors);
  checkRings(report, filled, errors);
  checkEvidence(facts, report, errors);
  checkNotCovered(facts, report, filled, errors);
  for (const [at, text] of textFields(report).filter(([, value]) =>
    CODE.test(value),
  )) {
    errors.push(`${at}: plain words only, no code: "${text}"`);
  }
  return errors;
};

export { checkReport, placeFiles };
