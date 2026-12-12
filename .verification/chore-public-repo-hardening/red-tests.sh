#!/usr/bin/env bash
# Breaks the pin check three ways, shows the criterion check that notices,
# and restores the script byte-for-byte. Run from the repo root:
#   bash .verification/chore-public-repo-hardening/red-tests.sh
set -u
cd "$(dirname "$0")/../.."
f=.github/scripts/check-action-pins.mjs
t=$(mktemp -d)
trap 'cp "$t/bak" "$f"; rm -rf "$t"' EXIT
cp "$f" "$t/bak"
mkdir "$t/c"
printf 'steps:\n  - uses: actions/checkout@3d3c42e\n  - uses: actions/checkout@v7 # v7.0.1\n' > "$t/c/x.yml"
restore() { cp "$t/bak" "$f"; cmp "$t/bak" "$f" && echo "restored, byte-identical"; }

echo "--- intact: both refs fail"
node "$f" "$t/c" 2>&1 | sed "s|$t|<tmp>|"; echo "exit=${PIPESTATUS[0]}"

echo "--- bug 1: accept 7-40 hex chars (A4's short-SHA line goes missing)"
sed -i 's/\[0-9a-f\]{40}/[0-9a-f]{7,40}/' "$f"
node "$f" "$t/c" 2>&1 | sed "s|$t|<tmp>|"; echo "exit=${PIPESTATUS[0]}"
restore

echo "--- bug 2: trailing '# vX' comment not stripped (A2 goes red on the real repo)"
sed -i 's/.replace(trailingComment, "")//' "$f"
node "$f" .github 2>&1 | tail -2; echo "exit=${PIPESTATUS[0]}"
restore

echo "--- bug 3: missing-directory guard removed (A5 exits 0 silently)"
sed -i 's/files.length === 0/false/' "$f"
node "$f" /nonexistent; echo "exit=$?"
restore

echo "--- bug 4: split on \\n only (a CRLF file with a tag pin passes silently)"
mkdir "$t/crlf"
printf 'steps:\r\n  - uses: actions/checkout@v1\r\n' > "$t/crlf/crlf.yml"
echo "intact:"; node "$f" "$t/crlf" 2>&1 | sed "s|$t|<tmp>|"; echo "exit=${PIPESTATUS[0]}"
sed -i 's/.split(lineBreak)/.split("\\n")/' "$f"
echo "broken:"; node "$f" "$t/crlf" 2>&1 | sed "s|$t|<tmp>|"; echo "exit=${PIPESTATUS[0]}"
restore

echo "--- bug 5: symlinks dropped (a linked tag-pinned file is never read)"
mkdir "$t/links"
printf 'steps:\n  - uses: actions/checkout@v1\n' > "$t/target.txt"
ln -s "$t/target.txt" "$t/links/link.yml"
echo "intact:"; node "$f" "$t/links" 2>&1 | sed "s|$t|<tmp>|"; echo "exit=${PIPESTATUS[0]}"
sed -i 's/(entry.isFile() || entry.isSymbolicLink())/entry.isFile()/' "$f"
echo "broken:"; node "$f" "$t/links" 2>&1 | sed "s|$t|<tmp>|"; echo "exit=${PIPESTATUS[0]}"
restore
