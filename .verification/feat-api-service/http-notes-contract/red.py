# Applies one deliberate break per behaviour, runs the whole contract test file
# (its "unused route" test needs every test before it), restores the file from
# a backup and checks it with cmp.
# Usage (from anywhere): python3 red.py [break-name ...]   (no names: all)
import filecmp, os, shutil, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, "..", "..", ".."))
adapters = os.path.join(root, "packages", "adapters")
scratch = os.environ.get("RED_BACKUPS", "/tmp/claude-1000/s/534319145632/scratchpad")
os.makedirs(scratch, exist_ok=True)

DELETE_ROUTE = """  routes.delete("/:id", async (context) => {
    const id = lookupIdSchema.safeParse(context.req.param("id"));
    if (id.success) {
      await deleteNote(sql, id.data);
    }
    return context.body(null, noContent);
  });

"""
RETURN_ROUTES = "  return routes;\n}"
HISTORY_ROUTE = """  routes.get("/:id/history", (context) => context.json([], ok));

  return routes;
}"""
GET_404 = """      if (response.status === notFound) {
        return;
      }
"""
BAD_REQUEST = """      if (response.status === badRequest) {
        throw new Error(
          `Note "${valid.id}" cannot be saved:\\n${await errorText(response)}`,
        );
      }
"""
FAILING_LOG_TEST = """        createApi({ sql, log: (message) => logged.push(message) }),"""

# (log name, file, [(old, new, expected count)])
breaks = [
  ("red-1-delete-route-removed", "services/api/src/notes/routes.ts",
   [(DELETE_ROUTE, "", 1)]),
  ("red-2-unused-history-route", "services/api/src/notes/routes.ts",
   [(RETURN_ROUTES, HISTORY_ROUTE, 1)]),
  ("red-3-get-rejects-on-404", "packages/adapters/http/httpNotesRepository.ts",
   [(GET_404, "", 1)]),
  ("red-4-save-skips-noteToStore", "packages/adapters/http/httpNotesRepository.ts",
   [("const valid = noteToStore(note);", "const valid = note;", 1)]),
  ("red-5-400-not-a-refusal", "packages/adapters/http/httpNotesRepository.ts",
   [(BAD_REQUEST, "", 1)]),
  ("red-6-unexpected-status-drops-error", "packages/adapters/http/httpNotesRepository.ts",
   [("return parsed.success ? parsed.data.error : response.statusText;",
     "return response.statusText;", 1)]),
  # Probe of the contract test's own guard: a 500 under failingOnLog fails
  # the test even though the client's rejection was expected.
  ("red-7-failing-on-log", "packages/adapters/http/httpNotesRepository.contract.test.ts",
   [(FAILING_LOG_TEST,
     "        createApi({ sql, log: failingOnLog() }),", 1),
    ("    expect(logged).toStrictEqual([\"Request failed\"]);\n",
     "    expect(logged).toStrictEqual([]);\n", 1)]),
  ("red-8-dot-ids-get-delete", "packages/adapters/http/httpNotesRepository.ts",
   [("""      if (dotSegments.has(id)) {
        return;
      }
""", "", 2)]),
  ("red-9-dot-ids-save", "packages/adapters/http/httpNotesRepository.ts",
   [("      if (dotSegments.has(valid.id)) {", "      if (false) {", 1)]),
  ("red-10-non-json-body", "packages/adapters/http/httpNotesRepository.ts",
   [("""  try {
    body = await response.json();
  } catch (cause) {
    throw new Error(`${cannotRead}: the body is not JSON.`, { cause });
  }
""", "  body = await response.json();\n", 1)]),
]

wanted = sys.argv[1:]
for name, path, replacements in breaks:
    if wanted and name not in wanted:
        continue
    f = os.path.join(root, path)
    backup = os.path.join(scratch, f"{name}.bak")
    shutil.copyfile(f, backup)
    s = open(f).read()
    for old, new, count in replacements:
        assert s.count(old) == count, (name, old, s.count(old))
        s = s.replace(old, new)
    open(f, "w").write(s)
    diff = subprocess.run(["diff", "-u", backup, f], capture_output=True, text=True).stdout
    cmd = ["timeout", "300", "pnpm", "exec", "vitest", "run", "--project", "contract"]
    r = subprocess.run(cmd, cwd=adapters, capture_output=True, text=True)
    shutil.copyfile(backup, f)
    cmpr = subprocess.run(["cmp", backup, f], capture_output=True, text=True)
    same = filecmp.cmp(backup, f, shallow=False)
    git = subprocess.run(["git", "diff", "--stat", "--", path], cwd=root, capture_output=True, text=True).stdout
    with open(os.path.join(here, f"{name}.log"), "w") as out:
        out.write(f"# Break in {path}\n{diff}\n"
                  f"# $ {' '.join(cmd[2:])}  (in packages/adapters)\n"
                  f"{r.stdout}{r.stderr}\nexit={r.returncode}\n"
                  f"# restore: cmp backup file -> exit={cmpr.returncode} {'identical' if same else 'DIFFERENT'}\n"
                  f"# git diff --stat -- {path}: {git.strip() or '(nothing)'}\n")
    print(name, "exit", r.returncode, "restored identical" if same and cmpr.returncode == 0 else "NOT RESTORED")
