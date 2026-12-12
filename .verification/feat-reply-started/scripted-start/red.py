"""Applies one deliberate bug to scriptedAssistant.ts, runs the guard, restores.

Run from the worktree root:
  python3 .verification/feat-reply-started/scripted-start/red.py [name ...]
With no names, runs every bug. Each writes red-<name>.log beside this file.
"""
import filecmp, shutil, subprocess, sys, pathlib

here = pathlib.Path(__file__).parent
src = pathlib.Path("packages/adapters/memory/scriptedAssistant.ts")
test = ["timeout", "300", "pnpm", "--filter", "@nanite/adapters", "exec", "vitest", "run", "--project", "browser"]
types = ["timeout", "300", "pnpm", "--filter", "@nanite/adapters", "check:types"]

bugs = {
    "implied-start-on-text": (
        "    yield* startReply(reply, signal);\n    if (!reply.partOpen) {",
        "    if (!reply.partOpen) {", test),
    "implied-start-before-finished": (
        "  yield* startReply(reply, signal);\n  yield { type: \"finished\" };",
        "  yield { type: \"finished\" };", test),
    "start-step-sends-nothing": (
        "  } else if (\"start\" in step) {\n    yield* startReply(reply, signal);",
        "  } else if (\"start\" in step) {\n    // deliberate bug", test),
    "start-twice-allowed": ("      if (started) {", "      if (started && false) {", test),
    "start-after-text-allowed": ("      } else if (said) {", "      } else if (said && false) {", test),
    "empty-say-counts-as-text": (
        "if (\"say\" in step && step.say !== \"\") {", "if (\"say\" in step) {", test),
    "empty-say-starts": (
        "  for (const text of chunksOf(step.say, step.chunkSize)) {\n    yield* startReply(reply, signal);",
        "  yield* startReply(reply, signal);\n  for (const text of chunksOf(step.say, step.chunkSize)) {", test),
    "starts-before-first-step": (
        "  const reply: Reply = { started: false, partOpen: false };",
        "  const reply: Reply = { started: false, partOpen: false };\n  yield* startReply(reply, signal);", test),
    "echo-no-start-pause": ("    { wait: startWaitMs },", "    { wait: 0 },", test),
    "hang-falls-into-else": (
        "  } else if (\"hang\" in step) {\n    await hangUntilAborted(signal);\n  } else {",
        "  } else {", types),
}

backup = here / "scriptedAssistant.ts.bak"
for name in sys.argv[1:] or bugs:
    old, new, cmd = bugs[name]
    text = src.read_text()
    assert text.count(old) == 1, f"{name}: anchor not found once"
    shutil.copyfile(src, backup)
    try:
        src.write_text(text.replace(old, new))
        run = subprocess.run(cmd, capture_output=True, text=True)
        (here / f"red-{name}.log").write_text(
            f"$ {' '.join(cmd)}\n{run.stdout}{run.stderr}\nexit={run.returncode}\n")
    finally:
        shutil.copyfile(backup, src)
    same = filecmp.cmp(backup, src, shallow=False)
    backup.unlink()
    print(f"{name} exit {run.returncode} {'restored identical' if same else 'RESTORE DIFFERS'}")
