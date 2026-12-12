# Checks that step-8.1-table.md lists every hit of the Step 8.1 grep, and nothing else.
# Run from the worktree root: python3 .verification/feat-result-ports/b8-docs-sweep/check-table.py
import re, subprocess, pathlib
here = pathlib.Path(__file__).parent
out = subprocess.run(
    ["grep", "-rn", "-i", "--exclude-dir=node_modules", r"reject\|throws\b",
     "packages/use-cases", "packages/adapters", "apps/web/src"],
    capture_output=True, text=True, check=True).stdout
grep = {(f.replace("packages/", ""), int(n)) for f, n, _ in (l.split(":", 2) for l in out.splitlines())}
table = set()
for line in (here / "step-8.1-table.md").read_text().splitlines():
    m = re.match(r"\| ((?:use-cases|adapters|apps)/[^:]+):([\d, ]+) \|", line)
    if m:
        table |= {(m.group(1), int(n)) for n in m.group(2).split(",")}
print(f"grep hits: {len(grep)}, table rows: {len(table)}")
print("missing from table:", sorted(grep - table))
print("in table, not in grep:", sorted(table - grep))
raise SystemExit(0 if grep == table else 1)
