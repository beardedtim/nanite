// Checks that check-evidence.mjs and scripts/pack-evidence.sh agree on what an evidence folder
// keeps loose: visual files, plus MANUAL_TEST_STEPS.md, blast-radius.html and evidence.tar.xz at
// its top. Everything else, report.json included, is packed.
// Run with: node --test '.github/scripts/*.test.mjs'
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHECK = join(ROOT, ".github/scripts/check-evidence.mjs");
const PACK = join(ROOT, "scripts/pack-evidence.sh");
const LINE = /\r?\n/u;
const NESTED_PAGE = /feat-x\/step-1\/blast-radius\.html: not packed/u;
const LOOSE_REPORT = /feat-x\/report\.json: not packed/u;
const LOOSE_NOTES = /\.verification\/notes\.md: not in an evidence folder/u;
// The fixture repo is configured on its own; nothing from the shell running the tests.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));

let repo;

const write = (path, text = "x\n") => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};

/** Stages `paths` in a fresh repo and runs check-evidence on it. */
const check = (paths) => {
  execFileSync("git", ["init", "--quiet"], { cwd: repo, env: ENV });
  for (const path of paths) {
    write(path);
  }
  execFileSync("git", ["add", "."], { cwd: repo, env: ENV });
  return spawnSync("node", [CHECK], { cwd: repo, encoding: "utf8", env: ENV });
};

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "evidence-test-"));
});

afterEach(() => rmSync(repo, { force: true, recursive: true }));

describe("check-evidence", () => {
  it("allows the blast radius page at the top of an evidence folder", () => {
    const run = check([
      ".verification/feat-x/blast-radius.html",
      ".verification/feat-x/MANUAL_TEST_STEPS.md",
      ".verification/feat-x/01-shot.png",
    ]);
    assert.equal(run.stderr, "");
    assert.equal(run.status, 0);
  });

  it("allows the .gitkeep that keeps an empty .verification/ in the repo", () => {
    const run = check([".verification/.gitkeep"]);
    assert.equal(run.stderr, "");
    assert.equal(run.status, 0);
  });

  it("fails on any other file directly in .verification/", () => {
    const run = check([".verification/notes.md"]);
    assert.equal(run.status, 1);
    assert.match(run.stderr, LOOSE_NOTES);
  });

  it("fails on the blast radius page below the top, and on a loose report.json", () => {
    const run = check([".verification/feat-x/step-1/blast-radius.html", ".verification/feat-x/report.json"]);
    assert.equal(run.status, 1);
    assert.match(run.stderr, NESTED_PAGE);
    assert.match(run.stderr, LOOSE_REPORT);
  });
});

describe("pack-evidence", () => {
  it("keeps the blast radius page loose and packs report.json and facts.json", () => {
    const folder = ".verification/feat-x";
    for (const name of ["blast-radius.html", "report.json", "facts.json", "MANUAL_TEST_STEPS.md", "01-shot.png"]) {
      write(`${folder}/${name}`, name === "MANUAL_TEST_STEPS.md" ? "# Steps\n" : "x\n");
    }
    execFileSync("bash", [PACK, folder], { cwd: repo, encoding: "utf8", env: ENV });
    for (const kept of ["blast-radius.html", "MANUAL_TEST_STEPS.md", "01-shot.png", "evidence.tar.xz"]) {
      assert.ok(existsSync(join(repo, folder, kept)), `${kept} should stay loose`);
    }
    assert.equal(existsSync(join(repo, folder, "report.json")), false);
    const packed = execFileSync("tar", ["-tJf", join(repo, folder, "evidence.tar.xz")], { encoding: "utf8" })
      .split(LINE)
      .filter((path) => path !== "")
      .sort((left, right) => left.localeCompare(right));
    assert.deepEqual(packed, ["facts.json", "report.json"]);
  });
});
