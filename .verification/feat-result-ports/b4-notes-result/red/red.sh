#!/usr/bin/env bash
# usage: red.sh <name> <file> <old-file> <new-file> <dir> <cmd...>
# Replaces the text in <old-file> with <new-file> in <file> (must occur once),
# runs <cmd> in <dir>, restores from backup and checks byte-identity.
set -u
name=$1; file=$2; old=$3; new=$4; dir=$5; shift 5
root=/home/mothew/Projects/nanite/.worktrees/b4-notes-result
out=/tmp/claude-1000/s/886223874028/scratchpad/red
cp "$root/$file" "$out/$name.bak"
python3 - "$root/$file" "$old" "$new" <<'PY'
import sys
p,o,n=sys.argv[1:]
s=open(p).read(); a=open(o).read(); b=open(n).read()
assert s.count(a)==1, "old text not found once"
open(p,'w').write(s.replace(a,b))
PY
(cd "$root/$dir" && timeout 500 "$@") > "$out/$name.log" 2>&1
echo "$name: test exit=$?"
cp "$out/$name.bak" "$root/$file"
cmp "$out/$name.bak" "$root/$file" && echo "$name: restored byte-identical"
grep -E "^ FAIL|Tests " "$out/$name.log" | sort -u | head -12
