// Summarises `depcruise --output-type json` from stdin: modules, deps, type-only deps, unresolved deps.
let s = "";
process.stdin.on("data", (c) => (s += c));
process.stdin.on("end", () => {
  const r = JSON.parse(s);
  const deps = r.modules.flatMap((m) => m.dependencies.map((d) => ({ from: m.source, ...d })));
  const typeOnly = deps.filter((d) => d.dependencyTypes.includes("type-only")).length;
  const unresolved = deps.filter((d) => d.couldNotResolve);
  console.log(`modules=${r.summary.totalCruised} deps=${r.summary.totalDependenciesCruised} typeOnly=${typeOnly} unresolved=${unresolved.length}`);
  for (const d of unresolved) console.log(`  unresolved: ${d.from} -> ${d.module}`);
});
