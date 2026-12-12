#!/usr/bin/env bash
# Run a plan skill in a fresh Docker sandbox (sbx) on the latest origin default branch.
#
#   .agents/sandbox/run.sh [--attach] [--base <ref>] <skill> <plan-path>
#
#   <skill>      a skill committed to this repo: implement-plan, make-plan, ...
#   <plan-path>  the plan (or, for make-plan, the brief); copied in if not on the base.
#   --base       start from <ref> instead of origin's default branch (fetched first).
#
# The sandbox is declared in sbxenv.yaml next to this file. By default the agent
# runs headless (`claude -p`) and its stream-json output goes to
# .scratch/sandbox-runs/<name>.log. With --attach you get the interactive session
# instead: detach with Ctrl-\, re-attach with `sbx run --name <name>`.
#
# Afterwards the sandbox's branches are fetched into this repo under the
# `sandbox-<name>` remote, and mirrored to refs/sandboxes/<name>/*, which survive
# `sbx rm --force <name>`. The sandbox is kept until you remove it.
set -euo pipefail

# All in main(), so bash parses the whole script before running any of it: a run
# lasts hours, and editing or pulling this file meanwhile must not change it.
main() {

usage() { sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 2; }
attach=0 base=""
while [[ "${1:-}" == --* ]]; do
  case "$1" in
    --attach) attach=1 ;;
    --base) base="${2:?--base needs a ref}"; shift ;;
    *) usage ;;
  esac
  shift
done
[[ $# -eq 2 ]] || usage
skill="$1" plan="$2"

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
cd "$repo"

[[ -f ".claude/skills/$skill/SKILL.md" ]] || { echo "no skill '$skill' in .claude/skills" >&2; exit 1; }
plan_rel="$(realpath --relative-to="$repo" "$plan")"
[[ -f "$plan_rel" ]] || { echo "plan not found: $plan" >&2; exit 1; }

# The latest code: the sandbox starts from origin's default branch, as fetched now.
git fetch --quiet origin
base="${base:-$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null || echo origin/main)}"
git rev-parse --verify --quiet "$base^{commit}" >/dev/null || { echo "unknown ref: $base" >&2; exit 1; }

# Tool versions come from the repo, so the kit never carries its own copy.
pnpm_version="$(sed -nE 's/.*"packageManager": *"pnpm@([^"+]+).*/\1/p' package.json)"
playwright_version="$(sed -nE 's/^  playwright@([0-9][^:]*):$/\1/p' pnpm-lock.yaml | head -n1)"
[[ -n "$pnpm_version" && -n "$playwright_version" ]] || { echo "could not read pnpm/playwright versions" >&2; exit 1; }

slug="$(basename "$plan_rel" .md | tr -c 'a-zA-Z0-9\n' '-' | tr 'A-Z' 'a-z' | cut -c1-24 | sed 's/-*$//')"
name="nanite-${skill}-${slug}-$(date +%m%d-%H%M)"
log="$repo/.scratch/sandbox-runs/$name.log"
mkdir -p "$(dirname "$log")"

echo "sandbox $name: $skill on $base ($(git rev-parse --short "$base")), pnpm $pnpm_version, playwright $playwright_version"

sbx env create --force --name "$name" \
  --env-arg pnpm="$pnpm_version" --env-arg playwright="$playwright_version" \
  "$here" >/dev/null

in_sandbox() { sbx exec -w "$repo" "$name" "$@"; }
# By commit, fetched from the read-only host source if the clone lacks it.
sha="$(git rev-parse "$base^{commit}")"
in_sandbox sh -c "git cat-file -e $sha 2>/dev/null || git fetch --quiet /run/sandbox/source $sha"
in_sandbox git checkout --quiet --detach "$sha"
if ! git cat-file -e "$base:$plan_rel" 2>/dev/null || ! git diff --quiet "$base" -- "$plan_rel"; then
  echo "plan is not on $base as it is here; copying it in"
  in_sandbox mkdir -p "$(dirname "$plan_rel")"
  sbx cp "$plan_rel" "$name:$repo/$plan_rel"
fi
in_sandbox pnpm install --frozen-lockfile >/dev/null

prompt="${SANDBOX_PROMPT:-/$skill $plan_rel}"
if (( attach )); then
  sbx run --name "$name" -w "$repo" -- "$prompt" || true
else
  echo "log: $log"
  in_sandbox claude -p "$prompt" --output-format stream-json --verbose >"$log" 2>&1 \
    || echo "claude exited non-zero; see $log" >&2
  tail -n 1 "$log" | jq -r '.result // empty' 2>/dev/null || true
fi

# Our own gate on whatever the agent left checked out, so a run's result never
# rests on the agent's word alone. The sandbox has its own Docker daemon, so
# test:slow's Testcontainers (Postgres) run there too.
checks="${log%.log}.checks.log"
head_desc="$(in_sandbox git log -1 --format='%h %s (%D)')"
echo
echo "Checking the sandbox's HEAD: $head_desc"
: >"$checks"
for check in code-check test:slow; do
  if in_sandbox pnpm "$check" >>"$checks" 2>&1; then
    echo "  PASS  pnpm $check"
  else
    echo "  FAIL  pnpm $check   (see $checks)"
  fi
done

git fetch --quiet "sandbox-$name"
echo
echo "Branches from $name:"
git branch -r --list "sandbox-$name/*" | grep -v '/HEAD' || true
echo "Shell in:  sbx exec -it $name bash"
echo "Remove:    sbx rm --force $name"
}

main "$@"
