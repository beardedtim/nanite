// Runs collect.mjs on a throwaway repo whose change and evidence are known, and checks the facts
// it writes. Run with: node --test .agents/skills/blast-radius/scripts/
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const COLLECT = join(dirname(fileURLToPath(import.meta.url)), "collect.mjs");

const AREAS = {
  areas: [
    { globs: ["src/shell/**"], name: "App frame", ring: 3 },
    { globs: ["src/chat/**"], name: "Chat", ring: 2 },
    { globs: ["src/notes/**"], name: "Notes", ring: 2 },
    { globs: ["src/sign-in/**"], name: "Sign-in", ring: 2 },
    { globs: ["src/index.ts"], name: "Entry points", ring: 2 },
    { globs: ["**/package.json"], name: "Dependencies", ring: 4 },
    { globs: [".github/**"], name: "Checks", ring: 4 },
  ],
  codeowners: ".github/CODEOWNERS",
  ignore: [".verification/**"],
  outside: ["**/package.json"],
};

const STEPS = `# Manual test steps: chat

## Steps

1. Open the app.
   **Expect:** chat.

## Not covered

- **A failed reply**: the fake never fails.
  Covered by the unit tests.
- Screen readers.
`;

// Vitest's summary line, as pnpm prefixes it with the package.
const testLine = (passed) =>
  `apps/web test:       Tests  ${passed} passed (${passed})\n`;
const TESTS_AFTER = 3;
const TESTS_BEFORE = 2;
const LOG_PASSED = `${testLine(TESTS_AFTER)}exit=0\n`;
const LOG_BASELINE = testLine(TESTS_BEFORE);
const NEW_CODE = 1;
const EXISTING = 2;
const FRAME = 3;
const OUTSIDE = 4;
const RED = "| Bug | Test |\n| --- | --- |\n| one | a |\n| two | b |\n";

let repo;
let scratch;
let facts;

const write = (path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
// The author comes from git config alone, whatever the shell running the tests exports.
const gitEnv = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
);
const git = (...args) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8", env: gitEnv });

const buildRepo = () => {
  git("init", "--quiet", "--initial-branch=main");
  git("config", "user.name", "Test Builder");
  git("config", "user.email", "builder@example.com");
  write(
    "package.json",
    `${JSON.stringify({ dependencies: { "left-pad": "1.0.0" }, name: "fixture" })}\n`,
  );
  write(".github/CODEOWNERS", "/.github/ @owner\npackage.json @owner\n");
  write("src/index.ts", 'export { notes } from "./notes/notes";\n');
  write("src/notes/notes.ts", "export const notes = 1;\n");
  write("src/shell/Shell.ts", "export const shell = 1;\n");
  write("src/sign-in/signIn.ts", "export const signIn = 1;\n");
  git("add", ".");
  git("commit", "--quiet", "-m", "Base");
  git("switch", "--quiet", "-c", "feat/chat");
  write(
    "package.json",
    `${JSON.stringify({ dependencies: { "left-pad": "1.0.0", marked: "2.0.0" }, name: "fixture" })}\n`,
  );
  write("src/chat/chat.ts", "export const chat = 1;\n");
  write(
    "src/index.ts",
    'export { notes } from "./notes/notes";\nexport {\n  chat,\n} from "./chat/chat";\n',
  );
  write("src/notes/notes.ts", "export const notes = 2;\n");
  write("src/shell/Shell.ts", "export const shell = 2;\n");
  write(".verification/feat-chat/notes.md", "ignored by areas.json\n");
  git("add", ".");
  git("commit", "--quiet", "-m", "Add chat\n\nBy: Agent 47 (session-test)");
};

const buildEvidence = () => {
  const folder = join(repo, ".verification/feat-chat");
  const packed = join(scratch, "packed");
  const files = {
    "00-baseline.log": LOG_BASELINE,
    "step-1/REVIEW-1.md": "VERDICT: CHANGES REQUESTED\n",
    "step-1/REVIEW-2.md": "VERDICT: APPROVE\n",
    "step-1/SUMMARY.md": "# Step 1\n",
    "step-1/orchestrator-code-check.log": LOG_PASSED,
    "step-1/red-tests.md": RED,
    "step-2/REVIEW-1.md": "VERDICT: APPROVE\n",
    "step-2/SUMMARY.md": "# Step 2\n",
    "step-2/code-check.log": "exit=1\n",
    "step-2/orchestrator-code-check.log": LOG_PASSED,
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(packed, path)), { recursive: true });
    writeFileSync(join(packed, path), text);
  }
  execFileSync("tar", [
    "-cJf",
    join(folder, "evidence.tar.xz"),
    "-C",
    packed,
    ".",
  ]);
  writeFileSync(join(folder, "MANUAL_TEST_STEPS.md"), STEPS);
  writeFileSync(join(folder, "01-chat.png"), "not really a png");
  writeFileSync(join(folder, "flow.webm"), "not really a video");
};

/** Runs collect on the fixture repo and returns the facts it wrote. */
const collect = (...extra) => {
  // collect extracts the archive under the system temp folder; point it at one this test owns.
  const collectEnv = { ...gitEnv };
  collectEnv.TMPDIR = join(scratch, "tmp");
  const out = join(scratch, "facts.json");
  execFileSync(
    "node",
    [
      COLLECT,
      "--base",
      "main",
      "--areas",
      join(scratch, "areas.json"),
      "--out",
      out,
      ...extra,
    ],
    { cwd: repo, encoding: "utf8", env: collectEnv },
  );
  return JSON.parse(readFileSync(out, "utf8"));
};

const fileNamed = (path) => facts.files.find((file) => file.path === path);

before(() => {
  scratch = mkdtempSync(join(tmpdir(), "collect-test-"));
  repo = join(scratch, "repo");
  mkdirSync(join(scratch, "tmp"));
  mkdirSync(repo);
  buildRepo();
  buildEvidence();
  writeFileSync(join(scratch, "areas.json"), JSON.stringify(AREAS));
  facts = collect();
});

after(() => rmSync(scratch, { force: true, recursive: true }));

describe("collect: what the change touched", () => {
  it("labels each file added or modified, and leaves out ignored paths", () => {
    assert.deepEqual(
      facts.files.map((file) => [file.path, file.status]),
      [
        ["package.json", "modified"],
        ["src/chat/chat.ts", "added"],
        ["src/index.ts", "modified"],
        ["src/notes/notes.ts", "modified"],
        ["src/shell/Shell.ts", "modified"],
      ],
    );
  });

  it("proposes ring 1 for new files and for an entry file that only adds exports", () => {
    assert.equal(fileNamed("src/chat/chat.ts").ring, NEW_CODE);
    assert.equal(fileNamed("src/index.ts").ring, NEW_CODE);
  });

  it("proposes the area's ring for an edited file", () => {
    assert.equal(fileNamed("src/notes/notes.ts").ring, EXISTING);
    assert.equal(fileNamed("src/shell/Shell.ts").ring, FRAME);
  });

  it("puts dependency files in ring 4 and names the dependency added", () => {
    assert.equal(fileNamed("package.json").ring, OUTSIDE);
    assert.deepEqual(fileNamed("package.json").owners, ["@owner"]);
    assert.deepEqual(facts.dependencies, [
      {
        change: "added",
        field: "dependencies",
        file: "package.json",
        from: null,
        name: "marked",
        to: "2.0.0",
      },
    ]);
  });

  it("lists the areas the change did not touch", () => {
    assert.deepEqual(facts.untouched, ["Sign-in", "Checks"]);
  });

  it("names who built it, from authors and sign-offs", () => {
    assert.deepEqual(facts.people, {
      authors: ["Test Builder"],
      signedBy: ["Agent 47 (session-test)"],
    });
  });
});

describe("collect: what proof exists", () => {
  it("counts the pieces of work, reviews and rounds sent back", () => {
    assert.deepEqual(facts.evidence.work.pieces, [
      { approved: true, name: "step-1", reviews: 2, sentBack: 1 },
      { approved: true, name: "step-2", reviews: 1, sentBack: 0 },
    ]);
    assert.deepEqual(
      { ...facts.evidence.work, pieces: facts.evidence.work.pieces.length },
      { allApproved: true, pieces: 2, reviews: 3, sentBack: 1 },
    );
  });

  it("reads each check log's exit code and test counts, and picks the last piece's re-run as final", () => {
    const byPath = Object.fromEntries(
      facts.evidence.checks.map((check) => [check.path, check]),
    );
    assert.equal(byPath["00-baseline.log"].exit, null);
    assert.equal(byPath["step-2/code-check.log"].exit, 1);
    assert.deepEqual(byPath["step-1/orchestrator-code-check.log"].tests, [
      { failed: 0, passed: TESTS_AFTER, suite: "apps/web", total: TESTS_AFTER },
    ]);
    assert.equal(facts.evidence.final, "step-2/orchestrator-code-check.log");
    assert.equal(facts.evidence.baseline, "00-baseline.log");
  });

  it("lists red-test records, and lists screenshots and videos kept loose", () => {
    assert.deepEqual(facts.evidence.redTests, [
      { path: "step-1/red-tests.md" },
    ]);
    assert.deepEqual(facts.evidence.screenshots, ["01-chat.png"]);
    assert.deepEqual(facts.evidence.videos, ["flow.webm"]);
  });

  it("reads each Not covered item onto one line", () => {
    assert.deepEqual(facts.evidence.notCovered, [
      "A failed reply: the fake never fails. Covered by the unit tests.",
      "Screen readers.",
    ]);
  });

  it("reads the verdict and title from the change's own report", () => {
    const folder = join(scratch, "with-report");
    mkdirSync(folder);
    writeFileSync(
      join(folder, "REPORT.md"),
      "# Chat for everyone\n\n**Done, with gaps.** It works; screen readers were not tried.\n",
    );
    writeFileSync(join(folder, "ATTACK-LOG.md"), "# Attacks\n");
    const withReport = collect("--evidence", folder);
    assert.deepEqual(withReport.evidence.report, {
      path: "REPORT.md",
      title: "Chat for everyone",
      verdict: "Done, with gaps",
    });
    assert.deepEqual(withReport.evidence.attacks, ["ATTACK-LOG.md"]);
  });

  it("finds no report and no attack evidence when there is none", () => {
    assert.equal(facts.evidence.report.verdict, null);
    assert.deepEqual(facts.evidence.attacks, []);
  });

  it("removes the folder it extracted the archive into", () => {
    assert.deepEqual(readdirSync(join(scratch, "tmp")), []);
  });
});
