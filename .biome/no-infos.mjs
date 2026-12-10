// Fails when Biome reports any info-level diagnostic.
//
// `biome lint --error-on-warnings` exits 0 on infos, and the "all" preset
// runs hundreds of rules whose default severity is info (noAwaitInLoops,
// for one). Overriding each rule's severity would bloat biome.jsonc, so this
// reads the JSON reporter's count instead. `check:lint` runs it after the
// human-readable lint, which has already printed the diagnostics.
import { spawnSync } from "node:child_process";
import process from "node:process";

/** Room for the JSON report of a whole-repo lint. */
const maxReportBytes = 67_108_864; // 64 MiB

const run = spawnSync("biome", ["lint", "--reporter=json"], {
  encoding: "utf8",
  maxBuffer: maxReportBytes,
});
if (run.error !== undefined) {
  process.stderr.write(`Could not run biome: ${run.error.message}\n`);
  process.exit(1);
}

const { infos } = JSON.parse(run.stdout).summary;
if (infos > 0) {
  process.stderr.write(
    `Biome reported ${infos} info diagnostic(s); fix them like warnings.\n`,
  );
  process.exit(1);
}
