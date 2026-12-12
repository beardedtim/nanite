// Checks the workspace(), thirdParty() and aService regexes in .dependency-cruiser.mjs against
// real `resolved` values from `depcruise --output-type json` (stdin). The helpers are
// copied here verbatim; keep them in step with the config.
const workspace = (...names) => {
  const name = names.join("|");
  return `^(packages/(${name})/|@nanite/(${name})(/|$))`;
};
const thirdParty = (name) =>
  `(^|^@types/|/node_modules/|/node_modules/@types/|/node_modules/\\.pnpm/[^/]+/node_modules/)(${name})(/|$)`;
const aService = "^(services/|@nanite/service-)";
let s = "";
process.stdin.on("data", (c) => (s += c));
process.stdin.on("end", () => {
  const deps = JSON.parse(s).modules.flatMap((m) => m.dependencies.map((d) => ({ from: m.source, ...d })));
  let bad = 0;
  for (const d of deps) {
    if (d.dependencyTypes.includes("core")) continue;
    // The package name as written in the import: "@scope/name" or "name".
    const parts = d.module.split("/");
    const pkg = d.module.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
    if (pkg.startsWith(".")) continue;
    const re = pkg.startsWith("@nanite/service-")
      ? new RegExp(aService)
      : pkg.startsWith("@nanite/")
      ? new RegExp(workspace(pkg.slice("@nanite/".length)))
      : new RegExp(thirdParty(pkg.replace(/[.]/g, "\\.")));
    const hit = re.test(d.resolved);
    if (!hit) bad++;
    console.log(`${hit ? "match" : "MISS "}  ${d.module}  ->  ${d.resolved}${d.couldNotResolve ? "  (unresolved)" : ""}`);
  }
  console.log(bad === 0 ? "every import matched its helper" : `${bad} imports missed`);
  process.exitCode = bad === 0 ? 0 : 1;
});
