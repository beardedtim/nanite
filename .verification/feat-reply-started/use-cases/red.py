"""Deliberate bugs, one per behaviour. For each: back up the file, apply the
bug, run the use-case tests, save the log, restore and `cmp` against the
backup. Run from the repo root:

    python3 .verification/feat-reply-started/use-cases/red.py [name ...]
"""

import filecmp
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
CHAT = ROOT / "packages/use-cases/chat"

BUGS = {
    "red-1-no-replyStarted": (
        "sendMessage.ts",
        """    started = true;
    return [{ type: "replyStarted", ...reply }];""",
        """    started = true;
    return [];""",
    ),
    "red-2-every-started-starts": (
        "sendMessage.ts",
        """        // The start is no Part's business: `starting` reports it.
        return [];""",
        """        return [{ type: "replyStarted", ...reply }];""",
    ),
    "red-3-started-before-any-chunk": (
        "sendMessage.ts",
        """      const start = starting(reply);
      for await""",
        """      const start = starting(reply);
      yield* start();
      for await""",
    ),
    "red-4-silent-chunk-does-not-start": (
        "sendMessage.ts",
        """        yield* start();
        if (chunk.type === "finished") {""",
        """        if (
          chunk.type === "started" ||
          chunk.type === "finished" ||
          chunk.type === "textDelta" ||
          (chunk.type === "partStarted" && isPartKind(chunk.kind))
        ) {
          yield* start();
        }
        if (chunk.type === "finished") {""",
    ),
    "red-5-throw-at-start-swallowed": (
        "sendMessage.ts",
        """        yield* start();
        if (chunk.type === "finished") {""",
        """        try {
          yield* start();
        } catch {
          // swallowed
        }
        if (chunk.type === "finished") {""",
    ),
    "red-6-requested-is-streaming": (
        "chatReducer.ts",
        """            outcome: { state: "replying", phase: "waiting" },""",
        """            outcome: { state: "replying", phase: "streaming" },""",
    ),
    "red-7-replyStarted-ignored": (
        "chatReducer.ts",
        """    case "replyStarted":
      return changingReply(state, event, streaming(unchanged));""",
        """    case "replyStarted":
      return state;""",
    ),
    "red-8-dropped-content-keeps-waiting": (
        "chatReducer.ts",
        """    return reply.outcome.state === "replying" &&
      reply.outcome.phase === "waiting\"""",
        """    return changed !== undefined &&
      reply.outcome.state === "replying" &&
      reply.outcome.phase === "waiting\"""",
    ),
    "red-9-textDelta-keeps-waiting": (
        "chatReducer.ts",
        """        streaming((reply) => {
          const part = reply.parts[event.index];""",
        """        ((reply) => {
          const part = reply.parts[event.index];""",
    ),
    "red-10-streaming-reply-copied": (
        "chatReducer.ts",
        """      : changed;
  };""",
        """      : (changed ?? { ...reply });
  };""",
    ),
    "red-11-replyStarted-unguarded": (
        "chatReducer.ts",
        """    case "replyStarted":
      return changingReply(state, event, streaming(unchanged));""",
        """    case "replyStarted": {
      const conversation = conversationIn(state, event.conversationId);
      return withConversation(state, {
        ...conversation,
        messages: conversation.messages.map((message) =>
          message.id === event.messageId && message.role === "assistant"
            ? { ...message, outcome: { state: "replying", phase: "streaming" } }
            : message,
        ),
      });
    }""",
    ),
    "red-12-partFinished-unguarded": (
        "chatReducer.ts",
        """      return changingReply(state, event, streaming(unchanged));
    case "replyFinished":""",
        """      return withConversation(
        state,
        conversationIn(state, event.conversationId),
      );
    case "replyFinished":""",
    ),
    "red-13-phase-optional-string": (
        "conversation.ts",
        """export const replyPhaseSchema = z.enum(["waiting", "streaming"]);""",
        """export const replyPhaseSchema = z.string().optional();""",
    ),
    "red-14-waiting-reply-cannot-end": (
        "chatReducer.ts",
        """  if (reply?.role !== "assistant" || reply.outcome.state !== "replying") {
    return state;
  }""",
        """  if (reply?.role !== "assistant" || reply.outcome.state !== "replying") {
    return state;
  }
  if (settles && reply.outcome.phase === "waiting") {
    return state;
  }""",
    ),
    "red-15-archive-keeps-waiting-reply": (
        "chatReducer.ts",
        """  return message.role === "assistant" && message.outcome.state === "replying"
    ? { ...message, outcome: { state: "stopped" } }""",
        """  return message.role === "assistant" &&
    message.outcome.state === "replying" &&
    message.outcome.phase === "streaming"
    ? { ...message, outcome: { state: "stopped" } }""",
    ),
}


def run(name: str) -> None:
    file, old, new = BUGS[name]
    path = CHAT / file
    backup = HERE / f".{name}.bak"
    shutil.copyfile(path, backup)
    try:
        text = path.read_text()
        if text.count(old) != 1:
            raise SystemExit(f"{name}: the code to break was not found once")
        path.write_text(text.replace(old, new))
        result = subprocess.run(
            ["timeout", "120", "pnpm", "exec", "vitest", "run"],
            cwd=ROOT / "packages/use-cases",
            capture_output=True,
            text=True,
        )
        log = HERE / f"{name}.log"
        log.write_text(result.stdout + result.stderr + f"\nexit={result.returncode}\n")
    finally:
        shutil.copyfile(backup, path)
    same = filecmp.cmp(backup, path, shallow=False)
    backup.unlink()
    print(
        f"{name} exit {result.returncode} "
        f"{'restored identical' if same else 'RESTORE DIFFERS'}"
    )


for name in sys.argv[1:] or BUGS:
    run(name)
