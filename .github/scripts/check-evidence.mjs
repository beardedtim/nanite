// Fails when a committed file under .verification/ is neither visual evidence nor one of the
// files each evidence folder keeps loose at its top.
//
// Each folder holds its visual evidence (images, videos, terminal recordings) as files, anywhere
// in the folder, plus its top-level MANUAL_TEST_STEPS.md, blast-radius.html (the page the
// blast-radius skill writes) and evidence.tar.xz. Everything else (logs, reports, reviews,
// scripts, the blast-radius skill's facts.json and report.json) belongs in that archive, which
// `scripts/pack-evidence.sh` makes. The one file allowed directly in .verification/ is the .gitkeep
// that keeps the folder in the repo when no evidence is committed. It reads the files git tracks or has staged, so evidence still
// being written is not checked until it is added.
//
// Usage: node .github/scripts/check-evidence.mjs
import { execFileSync } from "node:child_process";
import process from "node:process";

// Keep in step with `visual` and `kept_at_top` in scripts/pack-evidence.sh.
const VISUAL = /\.(?:png|jpe?g|gif|webp|svg|avif|webm|mp4|mov|cast)$/iu;
const KEPT_AT_TOP = new Set(["MANUAL_TEST_STEPS.md", "blast-radius.html", "evidence.tar.xz"]);
const ROOT = ".verification/";
const KEEP = `${ROOT}.gitkeep`;

const tracked = execFileSync("git", ["ls-files", "-z", "--", ROOT], {
  encoding: "utf8",
})
  .split("\0")
  .filter((path) => path !== "");

const allowed = (path) => {
  if (path === KEEP) {
    return true;
  }
  const [folder, ...rest] = path.slice(ROOT.length).split("/");
  if (folder === "" || rest.length === 0) {
    // A file directly in .verification/, outside any folder.
    return false;
  }
  return VISUAL.test(path) || (rest.length === 1 && KEPT_AT_TOP.has(rest[0]));
};

const problems = tracked.filter((path) => !allowed(path));

const inNoFolder = (path) => !path.slice(ROOT.length).includes("/");

if (problems.length > 0) {
  const folders = [
    ...new Set(
      problems
        .filter((path) => !inNoFolder(path))
        .map((path) => path.split("/").slice(0, 2).join("/")),
    ),
  ];
  process.stderr.write(
    `${problems
      .map((path) =>
        inNoFolder(path)
          ? `${path}: not in an evidence folder (move it into .verification/<branch>/)`
          : `${path}: not packed`,
      )
      .join("\n")}\n`,
  );
  process.stderr.write(
    `${problems.length} evidence file(s) outside evidence.tar.xz.` +
      (folders.length > 0
        ? ` Pack them with:\n${folders.map((folder) => `  scripts/pack-evidence.sh ${folder}\n`).join("")}`
        : "\n"),
  );
  process.exit(1);
}
