// Checks the path matching behind areas.json and CODEOWNERS.
// Run with: node --test '.agents/skills/blast-radius/scripts/*.test.mjs'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { globToRegExp, ownersOf, parseCodeowners } from "./lib/match.mjs";

describe("matching paths", () => {
  it("keeps * inside one folder and lets ** cross folders", () => {
    assert.ok(globToRegExp("src/*.ts").test("src/a.ts"));
    assert.ok(!globToRegExp("src/*.ts").test("src/deep/a.ts"));
    assert.ok(globToRegExp("**/package.json").test("package.json"));
    assert.ok(
      globToRegExp("**/package.json").test("packages/lib/package.json"),
    );
  });

  it("reads CODEOWNERS the way GitHub does: anywhere, anchored, folders, last rule wins", () => {
    const rules = parseCodeowners(
      "# comment\nAGENTS.md @a\n/.docs/ @b\n/scripts/ @c\n/scripts/keep.sh @d\n",
    );
    assert.deepEqual(ownersOf(rules, "packages/x/AGENTS.md"), ["@a"]);
    assert.deepEqual(ownersOf(rules, ".docs/adr/1.md"), ["@b"]);
    assert.deepEqual(ownersOf(rules, "src/.docs/x.md"), []);
    assert.deepEqual(ownersOf(rules, "scripts/keep.sh"), ["@d"]);
    assert.deepEqual(ownersOf(rules, "README.md"), []);
  });
});
