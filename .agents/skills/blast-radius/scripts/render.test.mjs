// Checks what the page says, and that render.mjs writes it only for a report that passes.
// Run with: node --test '.agents/skills/blast-radius/scripts/*.test.mjs'
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  EXISTING,
  FACTS,
  FRAME,
  goodReport,
  NEW_CODE,
  OUTSIDE,
} from "./fixture.mjs";
import { buildPage, defaultRing, headline } from "./lib/page.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const RENDER = join(HERE, "render.mjs");
const DATA =
  /<script type="application\/json" id="blast-radius-data">\s*(?<json>[\s\S]*?)\s*<\/script>/u;
const MADE_UP = /made-up\.log is not in the evidence folder/u;

describe("render: what the page says", () => {
  const page = buildPage(FACTS, goodReport());

  it("places each file in the ring the report moves it to", () => {
    const newCode = page.rings.find((candidate) => candidate.id === NEW_CODE);
    assert.deepEqual(
      newCode.areas.flatMap((area) => area.files.map((entry) => entry.path)),
      ["src/chat.ts", "src/index.ts"],
    );
  });

  it("opens on the outermost edited ring with a Not checked row", () => {
    assert.equal(page.defaultRing, EXISTING);
    const rings = [
      { claims: [{ status: "Not checked" }], files: 1, id: NEW_CODE },
      { claims: [{ status: "Seen" }], files: 1, id: EXISTING },
      { claims: [{ status: "Not checked" }], files: 1, id: FRAME },
      { claims: [{ status: "Seen" }], files: 1, id: OUTSIDE },
    ];
    assert.equal(defaultRing(rings), FRAME);
    assert.equal(
      defaultRing(
        rings.map((entry) => ({ ...entry, claims: [{ status: "Seen" }] })),
      ),
      OUTSIDE,
    );
  });

  it("sums up how far it reaches and how many rings need a look", () => {
    assert.equal(page.headline, "Reaches 2 rings · 1 needs a look from you");
    assert.equal(
      headline([{ claims: [{ status: "Seen" }], files: 1, id: NEW_CODE }]),
      "Reaches 1 ring · nothing needs a look from you",
    );
  });

  it("reads the checks from the logs, and says when a log left no exit code", () => {
    assert.deepEqual(
      page.checks.slice(0, 2).map((row) => [row.status, row.text]),
      [
        [
          "Passed",
          "The final full check passed, exit code 0, with 5 tests passing.",
        ],
        [
          "Not recorded",
          "Before the change, the full check left no exit code in its log, with no test counts in its log.",
        ],
      ],
    );
  });

  it("lists the red-test records without guessing how many tests they hold", () => {
    const facts = {
      ...FACTS,
      evidence: { ...FACTS.evidence, redTests: [{ path: "step-1/check.log" }] },
    };
    const row = buildPage(facts, goodReport()).checks.find((candidate) =>
      candidate.text.includes("failing on purpose"),
    );
    assert.deepEqual(
      [row.status, row.text],
      [
        "Recorded",
        "1 file records tests seen failing on purpose. Open them to see what was broken and which test caught it.",
      ],
    );
  });

  it("shows no verdict when the change has no report, and an empty attack log", () => {
    assert.equal(page.verdict, null);
    assert.deepEqual(page.attacks, { entries: [], run: false });
  });
});

describe("render: the command", () => {
  let folder;
  before(() => {
    folder = mkdtempSync(join(tmpdir(), "render-test-"));
    writeFileSync(join(folder, "facts.json"), JSON.stringify(FACTS));
  });
  after(() => rmSync(folder, { force: true, recursive: true }));

  it("writes the page, with the data in it and no way to close its script tag", () => {
    const report = { ...goodReport(), title: "Chat </script><b>x</b>" };
    writeFileSync(join(folder, "report.json"), JSON.stringify(report));
    execFileSync("node", [RENDER, "--evidence", folder]);
    const html = readFileSync(join(folder, "blast-radius.html"), "utf8");
    const data = JSON.parse(html.match(DATA).groups.json);
    assert.equal(data.title, "Chat </script><b>x</b>");
    assert.equal(html.match(DATA).groups.json.includes("</script>"), false);
  });

  it("writes nothing and says why when report.json breaks a rule", () => {
    rmSync(join(folder, "blast-radius.html"), { force: true });
    const report = goodReport();
    report.claims[0].evidence = ["made-up.log"];
    writeFileSync(join(folder, "report.json"), JSON.stringify(report));
    const run = spawnSync("node", [RENDER, "--evidence", folder], {
      encoding: "utf8",
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, MADE_UP);
    assert.equal(existsSync(join(folder, "blast-radius.html")), false);
  });
});
