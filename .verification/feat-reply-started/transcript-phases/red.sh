#!/usr/bin/env bash
# Usage: red.sh <name> <old> <new>  (run from the worktree root)
# Applies one deliberate bug to Transcript.tsx, runs the transcript tests,
# restores the file and checks it is byte-identical.
set -u
F=packages/widgets/transcript/Transcript.tsx
E=.verification/feat-reply-started/transcript-phases
cp "$F" /tmp/claude-1000/s/996242947503/scratchpad/Transcript.bak
python3 -c 'import sys;p,o,n=sys.argv[1:];s=open(p).read();assert s.count(o)==1,o;open(p,"w").write(s.replace(o,n))' "$F" "$2" "$3"
(cd packages/widgets && timeout 300 pnpm exec vitest run transcript) > "$E/red-$1.log" 2>&1
echo "vitest exit=$?" >> "$E/red-$1.log"
cp /tmp/claude-1000/s/996242947503/scratchpad/Transcript.bak "$F"
cmp "$F" /tmp/claude-1000/s/996242947503/scratchpad/Transcript.bak && echo "restore: byte-identical" >> "$E/red-$1.log"
grep -E "FAIL|Tests |vitest exit|restore" "$E/red-$1.log"
