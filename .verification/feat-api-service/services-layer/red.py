import shutil, subprocess, sys, filecmp
root = "/home/mothew/Projects/nanite/.worktrees/services-layer"
api = root + "/services/api"
E = root + "/.verification/feat-api-service/services-layer"
breaks = [
  ("red-1-applies-every-migration", "src/migrate.ts",
   "  const applied: string[] = [];\n", "  return [];\n  const applied: string[] = [];\n",
   "applies every migration to an empty database"),
  ("red-2-applies-nothing-twice", "src/migrate.ts",
   "files.filter((file) => !done.has(file))", "files",
   "applies nothing the second time"),
  ("red-3-any-working-directory-plan-break", "src/migrate.ts",
   'join(import.meta.dirname, "..", "migrations")', 'join(process.cwd(), "migrations")',
   "finds its migrations from any working directory"),
  ("red-3-any-working-directory-relative-path", "src/migrate.ts",
   'join(import.meta.dirname, "..", "migrations")', '"./migrations"',
   "finds its migrations from any working directory"),
  ("red-4-unknown-route-404", "src/api.ts",
   None, None,
   "answers an unknown route with 404 and an error body"),
]
for name, path, old, new, test in [b for b in breaks if b[0] in sys.argv[1:]]:
    f = f"{api}/{path}"; backup = f"/tmp/claude-1000/s/534319145632/scratchpad/{name}.bak"
    shutil.copyfile(f, backup)
    s = open(f).read()
    if old is None:
        lines = s.splitlines(keepends=True)
        i = next(i for i,l in enumerate(lines) if "app.notFound(" in l)
        j = i
        while not lines[j].rstrip().endswith(");"): j += 1
        removed = "".join(lines[i:j+1]); s = "".join(lines[:i] + lines[j+1:])
        old, new = removed, ""
    else:
        assert s.count(old) == 1, old
        s = s.replace(old, new)
    open(f, "w").write(s)
    diff = subprocess.run(["diff", "-u", backup, f], capture_output=True, text=True).stdout
    r = subprocess.run(["timeout", "300", "pnpm", "exec", "vitest", "run", "-t", test], cwd=api, capture_output=True, text=True)
    shutil.copyfile(backup, f)
    same = filecmp.cmp(backup, f, shallow=False)
    cmpr = subprocess.run(["cmp", backup, f], capture_output=True, text=True)
    with open(f"{E}/{name}.log", "w") as out:
        out.write(f"# Break in services/api/{path}\n{diff}\n# $ pnpm exec vitest run -t \"{test}\"  (in services/api)\n{r.stdout}{r.stderr}\nexit={r.returncode}\n# restore: cmp backup file -> exit={cmpr.returncode} {'identical' if same else 'DIFFERENT'}\n")
    print(name, "exit", r.returncode, "restored identical" if same and cmpr.returncode == 0 else "NOT RESTORED")
