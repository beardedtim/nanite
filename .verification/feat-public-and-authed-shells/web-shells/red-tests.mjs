// Plants one deliberate bug per behaviour, runs the tests that guard it, and
// restores the file byte for byte. Run from the repo root:
//   node .verification/feat-public-and-authed-shells/web-shells/red-tests.mjs
// Writes red-tests.log beside this script. Exits 1 if any bug went unnoticed
// or any file did not restore exactly.
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const web = "apps/web";
const src = (path) => join(web, "src", path);

/** Each bug: the file, its replacements (each `from` must occur once), and the tests to run. */
const bugs = [
  {
    id: "A7 prompt",
    bug: "A signed-out User gets the page itself, not the sign-in prompt",
    file: src("shell/AuthedShell.tsx"),
    edits: [
      ["<SignInPrompt label={sectionLinks[section].label} />", "{children}"],
    ],
    tests: ["test/opening-signed-in-pages.test.tsx", "-t", "sign in"],
  },
  {
    id: "A7 redirecting",
    bug: "The prompt's button stays enabled while leaving to sign in",
    file: src("shell/SignInPrompt.tsx"),
    edits: [["disabled={redirecting}", "disabled={false}"]],
    tests: ["test/opening-signed-in-pages.test.tsx", "-t", "asks the User"],
  },
  {
    id: "A8 loading screen",
    bug: "A loading Manifest shows the page instead of the loading screen",
    file: src("shell/AuthedShell.tsx"),
    edits: [
      [
        'case "loading":\n      return <LoadingScreen />;',
        'case "loading":\n      return <ShellLayout><ScreenFrame>{children}</ScreenFrame></ShellLayout>;',
      ],
    ],
    tests: ["test/opening-signed-in-pages.test.tsx", "-t", "loading screen"],
  },
  {
    id: "A9 not found",
    bug: "A Section the Manifest leaves out still opens",
    file: src("shell/AuthedShell.tsx"),
    edits: [["manifest.manifest?.sections.includes(section) === true", "true"]],
    tests: ["test/opening-signed-in-pages.test.tsx", "-t", "links only"],
  },
  {
    id: "A9/A10 links",
    bug: "The header links every Section, whatever the Manifest says",
    file: src("shell/Header.tsx"),
    edits: [
      [
        "...(manifest?.sections ?? []).map(",
        '...(["notes", "assistant"] as const).map(',
      ],
    ],
    tests: [
      "test/opening-signed-in-pages.test.tsx",
      "-t",
      "links only|linking no Section|no Section links",
    ],
  },
  {
    id: "A11 message",
    bug: "The failed Manifest's message is replaced by a generic one",
    file: src("shell/AuthedShell.tsx"),
    edits: [
      [
        "<Alert.Title>{manifest.error}</Alert.Title>",
        "<Alert.Title>Something went wrong.</Alert.Title>",
      ],
    ],
    tests: [
      "test/opening-signed-in-pages.test.tsx",
      "-t",
      "could not load|no longer accepts",
    ],
  },
  {
    id: "A11 retry",
    bug: "Try again does nothing",
    file: src("state/ManifestStateProvider.tsx"),
    edits: [
      [
        "retry: () => {\n        if (userId !== undefined) {\n          load(userId);\n        }\n      },",
        "retry: () => undefined,",
      ],
    ],
    tests: ["test/opening-signed-in-pages.test.tsx", "-t", "after Try again"],
  },
  {
    id: "A12 sign out",
    bug: "The Manifest outlives the Session it was loaded for",
    file: src("state/ManifestStateProvider.tsx"),
    edits: [
      ['      dispatch({ type: "forget" });\n', ""],
      [
        "const state =\n    userId !== undefined && held.userId === userId\n      ? held.state\n      : initialManifestState;",
        "const state = held.state;",
      ],
    ],
    tests: ["test/opening-signed-in-pages.test.tsx", "-t", "drops the Manifest"],
  },
  {
    id: "A13 name",
    bug: "The Account names the User as the Session does, ignoring the Manifest",
    file: src("shell/Header.tsx"),
    edits: [
      [
        "const userName = manifest?.user.name ?? state.user?.name;",
        "const userName = state.user?.name;",
      ],
    ],
    tests: ["test/opening-signed-in-pages.test.tsx", "-t", "names the User"],
  },
  {
    id: "A18 same User again",
    bug: "The load guard keeps the last ID through sign-out, so the same User never reloads",
    file: src("state/ManifestStateProvider.tsx"),
    edits: [
      [
        "lastSeenUserId.current = userId;\n    if (userId === undefined) {",
        "if (userId === undefined) {",
      ],
      ["    load(userId);\n  }, [userId, load]);", "    lastSeenUserId.current = userId;\n    load(userId);\n  }, [userId, load]);"],
    ],
    tests: ["test/signing-in.test.tsx", "-t", "loads the Manifest again"],
  },
  {
    id: "A18 no remount",
    bug: "Everything below the Manifest remounts when the User changes (as a key on the provider would)",
    file: src("state/ManifestStateProvider.tsx"),
    edits: [
      ["import {\n  type ReactNode,", "import {\n  Fragment,\n  type ReactNode,"],
      [
        "<ManifestStoreContext value={store}>{children}</ManifestStoreContext>",
        '<ManifestStoreContext value={store}><Fragment key={userId ?? "none"}>{children}</Fragment></ManifestStoreContext>',
      ],
    ],
    tests: ["test/signing-in.test.tsx", "-t", "finishes signing in at the callback"],
  },
  {
    id: "A21 Suspense in the shell",
    bug: "The shells hold no Suspense boundary for a lazy screen",
    file: src("shell/ScreenFrame.tsx"),
    edits: [
      [
        '<Suspense fallback={<p role="status">Loading…</p>}>{children}</Suspense>',
        "{children}",
      ],
    ],
    tests: ["test/loading-a-page.test.tsx"],
  },
];

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

/** The lines of a failed run worth reading: failed test names and assertion messages. */
function excerpt(output) {
  const clean = output.replace(/\u001b\[[0-9;]*m/g, "");
  const keep = clean
    .split("\n")
    .filter((line) =>
      /×|FAIL |Error:|Expected|Received|expected|Tests {2}|Test Files/.test(
        line,
      ),
    );
  return keep.slice(0, 14).join("\n");
}

const backups = mkdtempSync(join(tmpdir(), "red-tests-"));
const log = [];
let allRed = true;
try {
  for (const [index, bug] of bugs.entries()) {
    const backup = join(backups, `${index}.bak`);
    copyFileSync(bug.file, backup);
    let text = readFileSync(bug.file, "utf8");
    for (const [from, to] of bug.edits) {
      if (count(text, from) !== 1) {
        throw new Error(`${bug.id}: expected one match in ${bug.file} for:\n${from}`);
      }
      text = text.replace(from, () => to);
    }
    writeFileSync(bug.file, text);
    let run;
    try {
      run = spawnSync(
        "timeout",
        ["600", "pnpm", "exec", "vitest", "run", ...bug.tests],
        { cwd: web, encoding: "utf8" },
      );
    } finally {
      copyFileSync(backup, bug.file);
    }
    const restored = Buffer.compare(readFileSync(backup), readFileSync(bug.file)) === 0;
    const red = run.status !== 0;
    allRed &&= red && restored;
    log.push(
      [
        `## ${bug.id}`,
        `Bug: ${bug.bug} (${bug.file})`,
        `Run: (cd ${web} && pnpm exec vitest run ${bug.tests.map((arg) => JSON.stringify(arg)).join(" ")})`,
        `Exit: ${run.status} -> ${red ? "RED" : "STILL GREEN (bug not caught)"}`,
        `Restored byte-identical: ${restored ? "yes" : "NO"}`,
        "",
        excerpt(`${run.stdout}\n${run.stderr}`),
        "",
      ].join("\n"),
    );
    process.stdout.write(`${bug.id}: ${red ? "red" : "GREEN"}, restored=${restored}\n`);
  }
} finally {
  rmSync(backups, { recursive: true, force: true });
}

writeFileSync(join(here, "red-tests.log"), `${log.join("\n")}\nall red and restored: ${allRed}\n`);
process.exit(allRed ? 0 : 1);
