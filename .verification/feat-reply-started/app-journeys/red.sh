#!/usr/bin/env bash
# Breaks one behaviour at a time, runs the app journeys, restores the file
# from a backup and checks it is byte-identical.
# Run from the worktree root: bash .verification/feat-reply-started/app-journeys/red.sh
set -u
root=$(pwd)
out="$root/.verification/feat-reply-started/app-journeys"
backup=$(mktemp -d)

red() {
  local name=$1 file=$2 from=$3 to=$4
  cp "$file" "$backup/orig"
  python3 - "$file" "$from" "$to" <<'PY'
import sys
path, old, new = sys.argv[1:]
text = open(path).read()
assert text.count(old) == 1, f"expected one {old!r} in {path}"
open(path, "w").write(text.replace(old, new))
PY
  (cd apps/web && timeout 300 pnpm exec vitest run talking-to-the-assistant > "$out/red-$name.log" 2>&1)
  echo "$name: vitest exit=$?" | tee -a "$out/red-$name.log"
  cp "$backup/orig" "$file"
  if cmp "$file" "$backup/orig"; then echo "$name: restored byte-identical" | tee -a "$out/red-$name.log"; fi
}

red 1-waiting-says-replying packages/widgets/transcript/Transcript.tsx \
  'waiting: "Dialing the Assistant…"' 'waiting: "Assistant is replying…"'
red 2-waiting-has-cursor packages/widgets/transcript/Transcript.tsx \
  'outcome?.state === "replying" && outcome.phase === "streaming"' 'outcome?.state === "replying"'
red 3-streaming-says-dialing packages/widgets/transcript/Transcript.tsx \
  'streaming: "Assistant is replying…"' 'streaming: "Dialing the Assistant…"'
red 4-hang-starts-first packages/adapters/memory/scriptedAssistant.ts \
  '    await hangUntilAborted(signal);' '    yield* startReply(reply, signal);
    await hangUntilAborted(signal);'
red 5-stop-fails-reply packages/use-cases/chat/sendMessage.ts \
  '  if (aborted) {
    return { state: "stopped" };' '  if (aborted) {
    return { state: "failed", error: replyFailedMessage };'
red 6-started-stays-waiting packages/use-cases/chat/chatReducer.ts \
  '    case "replyStarted":
      return changingReply(state, event, streaming(unchanged));' '    case "replyStarted":
      return state;'
rm -r "$backup"
git -C "$root" status --short
