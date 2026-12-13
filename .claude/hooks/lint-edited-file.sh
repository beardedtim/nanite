#!/usr/bin/env bash
# PostToolUse hook: lint the file an Edit or Write just changed, so the agent sees a lint problem
# at the edit that caused it instead of at the end of the turn.
#
# It fails on what `pnpm check:lint` fails on: errors, warnings and infos. Exit 2 hands Biome's
# report back to the agent; the edit itself has already happened. Files outside the repo, and files
# Biome does not lint (Markdown, ignored paths), pass silently.
set -euo pipefail

root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}"
cd "$root"

file=$(node -e '
  let input = "";
  process.stdin.on("data", (chunk) => { input += chunk; });
  process.stdin.on("end", () => {
    process.stdout.write(JSON.parse(input).tool_input?.file_path ?? "");
  });
')

case "$file" in
  "") exit 0 ;;
  "$root"/*) file="${file#"$root"/}" ;;
  /*) exit 0 ;;
esac
[ -f "$file" ] || exit 0

biome=node_modules/.bin/biome
summary=$("$biome" lint --no-errors-on-unmatched --reporter=json "$file" 2>/dev/null |
  node -e '
    let input = "";
    process.stdin.on("data", (chunk) => { input += chunk; });
    process.stdin.on("end", () => {
      try {
        const { errors = 0, warnings = 0, infos = 0 } = JSON.parse(input).summary;
        process.stdout.write(String(errors + warnings + infos));
      } catch {
        process.stdout.write("0");
      }
    });
  ')

if [ "${summary:-0}" -gt 0 ]; then
  {
    echo "Biome found $summary problem(s) in $file. Fix them in the code (pnpm check:lint fails on warnings and infos too):"
    "$biome" lint --no-errors-on-unmatched --diagnostic-level=info "$file" 2>&1 || true
  } >&2
  exit 2
fi
