// Renders blast-radius.html from facts.json (what collect found) and report.json (the agent's
// judgement). It checks report.json first, and writes nothing if anything is wrong, so a page that
// exists is a page whose every proof row points at a real evidence file or says Not checked.
//
// Usage, from the repo root:
//   node .agents/skills/blast-radius/scripts/render.mjs --evidence .verification/<branch>
//     [--facts <facts.json>] [--report <report.json>] [--out <blast-radius.html>]
//
// --facts, --report and --out default to facts.json, report.json and blast-radius.html in the
// evidence folder.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { buildPage } from "./lib/page.mjs";
import { checkReport } from "./lib/report.mjs";

const SKILL = dirname(dirname(fileURLToPath(import.meta.url)));
// The data block, whose `{}` placeholder the data replaces.
const DATA_BLOCK =
  /(?<open><script type="application\/json" id="blast-radius-data">)[\s\S]*?(?<close><\/script>)/u;
// JSON inside <script> must not close the tag or open a comment: escape every `<`.
const OPEN_ANGLE = /</gu;

const { values } = parseArgs({
  options: {
    evidence: { type: "string" },
    facts: { type: "string" },
    out: { type: "string" },
    report: { type: "string" },
  },
});

if (values.evidence === undefined) {
  process.stderr.write("usage: render.mjs --evidence .verification/<branch>\n");
  process.exit(2);
}

const folder = resolve(values.evidence);
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const facts = read(values.facts ?? join(folder, "facts.json"));
const report = read(values.report ?? join(folder, "report.json"));
const schema = read(join(SKILL, "report.schema.json"));

const errors = checkReport(schema, facts, report);
if (errors.length > 0) {
  process.stderr.write(
    `${errors.join("\n")}\n${errors.length} problem(s) in report.json; nothing written.\n`,
  );
  process.exit(1);
}

const page = buildPage(facts, report);
const template = readFileSync(join(SKILL, "template.html"), "utf8");
const json = JSON.stringify(page).replace(OPEN_ANGLE, "\\u003c");
const out = resolve(values.out ?? join(folder, "blast-radius.html"));
writeFileSync(
  out,
  template.replace(DATA_BLOCK, (...match) => {
    const { close, open } = match.at(-1);
    return `${open}\n${json}\n${close}`;
  }),
);
process.stdout.write(`${relative(process.cwd(), out)}: ${page.headline}\n`);
