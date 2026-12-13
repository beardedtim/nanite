// Checks the rules render.mjs enforces on report.json before it writes a page.
// Run with: node --test '.agents/skills/blast-radius/scripts/*.test.mjs'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { FACTS, FRAME, goodReport, ring } from "./fixture.mjs";
import { checkReport } from "./lib/report.mjs";

const SCHEMA = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "..", "report.schema.json"),
    "utf8",
  ),
);

const problems = (change) => {
  const report = goodReport();
  change(report);
  return checkReport(SCHEMA, FACTS, report);
};

/** Each case breaks one rule in a copy of the good report, and names the problem render must report. */
const BROKEN = [
  [
    "refuses a field the schema does not know",
    (report) => {
      report.extra = true;
    },
    /unknown field "extra"/u,
  ],
  [
    "refuses a status the schema does not allow",
    (report) => {
      report.claims[0].status = "Probably fine";
    },
    /claims\[0\]\.status: must be one of/u,
  ],
  [
    "refuses proof that points at a file the evidence folder does not have",
    (report) => {
      report.claims[0].evidence = ["made-up.log"];
    },
    /made-up\.log is not in the evidence folder/u,
  ],
  [
    "refuses a row marked anything but Not checked with no evidence",
    (report) => {
      report.claims[0].evidence = [];
    },
    /"Seen" needs evidence/u,
  ],
  [
    "refuses a report that leaves a Not covered item out",
    (report) => {
      report.claims.pop();
    },
    /Not covered item 0 has no Not checked claim/u,
  ],
  [
    "refuses a Not covered item rounded up to Seen",
    (report) => {
      report.claims[1] = {
        ...report.claims[1],
        evidence: ["01-chat.png"],
        status: "Seen",
      };
    },
    /never "Seen"/u,
  ],
  [
    "refuses a ring with files but no words",
    (report) => {
      report.rings.pop();
    },
    /ring 2 has files but no entry/u,
  ],
  [
    "refuses words for a ring with no files",
    (report) => {
      report.rings.push(ring(FRAME));
    },
    /ring 3 has no files/u,
  ],
  [
    "refuses a move of a file the change did not touch",
    (report) => {
      report.moves.push({ path: "src/other.ts", ring: FRAME, why: "Because." });
    },
    /src\/other\.ts is not a file the change touched/u,
  ],
  [
    "refuses a screenshot that is not a loose image",
    (report) => {
      report.rings[0].screenshots[0].path = "step-1/check.log";
    },
    /screenshot step-1\/check\.log is not a loose image/u,
  ],
  [
    "refuses an attack log when there is no attack evidence",
    (report) => {
      report.attacks = [
        {
          evidence: ["01-chat.png"],
          status: "Seen",
          text: "Tried to break it.",
        },
      ];
    },
    /no attack evidence/u,
  ],
  [
    "refuses code in the words on the page",
    (report) => {
      report.rings[0].summary = "Adds `sendMessage`.";
    },
    /plain words only/u,
  ],
];

describe("render: rules on report.json", () => {
  it("accepts a report that follows every rule", () => {
    assert.deepEqual(
      problems(() => undefined),
      [],
    );
  });

  for (const [name, change, pattern] of BROKEN) {
    it(name, () => {
      const found = problems(change);
      assert.ok(
        found.some((message) => pattern.test(message)),
        `expected a problem matching ${pattern}, got: ${JSON.stringify(found)}`,
      );
    });
  }
});
