# Applies one deliberate break per behaviour, runs only the guarded test,
# restores the file from a backup and checks it with cmp.
# Usage (from anywhere): python3 red.py [break-name ...]   (no names: all)
import filecmp, os, shutil, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, "..", "..", ".."))
api = os.path.join(root, "services", "api")
scratch = os.environ.get("RED_BACKUPS", "/tmp/claude-1000/s/534319145632/scratchpad")

GET_ID = 'routes.get("/:id", async (context) => {\n    const id = lookupIdSchema.safeParse('
DELETE_BODY = """    if (id.success) {
      await deleteNote(sql, id.data);
    }
    return context.body(null, noContent);"""
UPSERT_CONFLICT = """    on conflict (id) do update set
      title = excluded.title,
      body = excluded.body,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at,
      unknown_fields = excluded.unknown_fields
"""
JSON_PARSE = """    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return context.json({ error: "The body is not JSON." }, badRequest);
    }
"""
ID_CHECK = """    if (note.data.id !== context.req.param("id")) {
      return context.json(
        { error: "The note's ID does not match the ID in the path." },
        badRequest,
      );
    }
"""

# (log name, file, [(old, new, expected count)], test name[, test file])
breaks = [
  ("red-01-unknown-fields-kept", "src/notes/store.ts",
   [(',\n      unknown_fields as "unknownFields"', "", 2)],
   "gives back a note as it was put, unknown fields included"),
  ("red-02-known-field-wins", "src/notes/wire.ts",
   [("{ ...unknownFields, ...known }", "{ ...known, ...unknownFields }", 1)],
   "lets a known field win over an unknown field of the same name"),
  ("red-03-put-replaces", "src/notes/store.ts",
   [(UPSERT_CONFLICT, "    on conflict do nothing\n", 1)],
   "replaces a note put again under the same ID"),
  ("red-04-uuidv7-only", "src/notes/wire.ts",
   [('.uuid({ version: "v7" })', ".string()", 1)],
   "refuses a note whose ID is not a UUIDv7, and stores nothing"),
  ("red-05-lowercase-only", "src/notes/wire.ts",
   [('\n  .refine((id) => id === id.toLowerCase(), "IDs must be lowercase")', "", 1)],
   "refuses an uppercase ID"),
  ("red-06-body-id-matches-path", "src/notes/routes.ts",
   [(ID_CHECK, "", 1)],
   "refuses a note whose body ID differs from the path"),
  ("red-07-millisecond-timestamps", "src/notes/wire.ts",
   [(".datetime({ precision: 3 })", ".datetime()", 1)],
   "refuses a timestamp that would not read back the same"),
  ("red-08-malformed-json-400", "src/notes/routes.ts",
   [(JSON_PARSE, "    const body: unknown = await context.req.json();\n", 1)],
   "refuses a body that is not JSON with 400"),
  ("red-09-malformed-id-finds-nothing", "src/notes/routes.ts",
   [(GET_ID, GET_ID.replace("lookupIdSchema", "z.string()"), 1)],
   "finds no note for an unknown or malformed ID"),
  ("red-10-delete-missing-is-done", "src/notes/routes.ts",
   [(DELETE_BODY, """    if (!id.success || (await getNote(sql, id.data)) === undefined) {
      return context.json(noSuchNote, notFound);
    }
    await deleteNote(sql, id.data);
    return context.body(null, noContent);""", 1)],
   "deleting an unknown or malformed ID is done"),
  ("red-11a-failure-plain-message", "src/api.ts",
   [('context.json({ error: "Something went wrong." }, failed)',
     "context.json({ error: String(cause) }, failed)", 1)],
   "answers a failure with a plain message, and logs the cause"),
  ("red-11b-failure-logged", "src/api.ts",
   [('    dependencies.log("Request failed", cause);\n', "", 1)],
   "answers a failure with a plain message, and logs the cause"),
  ("red-01b-unknown-fields-not-spread-into-row", "src/notes/wire.ts",
   [("return { id, title, body, createdAt, updatedAt, unknownFields };",
     "return { id, title, body, createdAt, updatedAt, unknownFields, ...unknownFields };", 1)],
   "gives back a note as it was put, unknown fields included"),
  ("red-12a-nul-refused", "src/notes/wire.ts",
   [("""  if (text.includes(nul)) {
    return "Postgres cannot store a NUL character (U+0000)";
  }
""", "", 1)],
   "refuses a note Postgres cannot store: a NUL", "test/unstorable-notes.test.ts"),
  ("red-12b-lone-surrogate-refused", "src/notes/wire.ts",
   [("""  if (loneSurrogate.test(text)) {
    return "Text must be well-formed Unicode (it holds a lone surrogate)";
  }
""", "", 1)],
   "refuses a note Postgres cannot store: a lone surrogate", "test/unstorable-notes.test.ts"),
  ("red-12c-field-names-checked", "src/notes/wire.ts",
   [("  const problem = unstorable(key);\n", "  const problem = undefined;\n", 1)],
   "refuses a note Postgres cannot store: a NUL in a field name", "test/unstorable-notes.test.ts"),
  ("red-12d-checked-at-any-depth", "src/notes/wire.ts",
   [("    findUnstorable(item, [...path, key], context);\n",
     "    if (path.length === 0) {\n      findUnstorable(item, [...path, key], context);\n    }\n", 1)],
   "refuses a note Postgres cannot store: a NUL deep in an unknown field", "test/unstorable-notes.test.ts"),
  ("red-12e-year-0000-refused", "src/notes/wire.ts",
   [("""
  .refine(
    (time) => !time.startsWith("0000-"),
    "Postgres cannot store year 0000",
  )""", "", 1)],
   "refuses a note Postgres cannot store: year 0000", "test/unstorable-notes.test.ts"),
  ("red-13-proto-field-refused", "src/notes/wire.ts",
   [("""  if (key === "__proto__") {
    // Parsing would set the object's prototype instead of keeping the field.
    return "A field cannot be named __proto__";
  }
""", "", 1)],
   "refuses an unknown field named __proto__", "test/unstorable-notes.test.ts"),
]

wanted = sys.argv[1:]
for name, path, replacements, test, *rest in breaks:
    test_file = rest[0] if rest else "test/notes.test.ts"
    if wanted and name not in wanted:
        continue
    f = os.path.join(api, path)
    backup = os.path.join(scratch, f"{name}.bak")
    shutil.copyfile(f, backup)
    s = open(f).read()
    for old, new, count in replacements:
        assert s.count(old) == count, (name, old, s.count(old))
        s = s.replace(old, new)
    open(f, "w").write(s)
    diff = subprocess.run(["diff", "-u", backup, f], capture_output=True, text=True).stdout
    r = subprocess.run(["timeout", "300", "pnpm", "exec", "vitest", "run", test_file, "-t", test],
                       cwd=api, capture_output=True, text=True)
    shutil.copyfile(backup, f)
    cmpr = subprocess.run(["cmp", backup, f], capture_output=True, text=True)
    same = filecmp.cmp(backup, f, shallow=False)
    with open(os.path.join(here, f"{name}.log"), "w") as out:
        out.write(f"# Break in services/api/{path}\n{diff}\n"
                  f"# $ pnpm exec vitest run {test_file} -t \"{test}\"  (in services/api)\n"
                  f"{r.stdout}{r.stderr}\nexit={r.returncode}\n"
                  f"# restore: cmp backup file -> exit={cmpr.returncode} {'identical' if same else 'DIFFERENT'}\n")
    print(name, "exit", r.returncode, "restored identical" if same and cmpr.returncode == 0 else "NOT RESTORED")
