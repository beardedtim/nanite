#!/usr/bin/env bash
# Run implement-plan in a fresh Docker sandbox (sbx) on the latest origin default branch.
#
#   .agents/sandbox/run.sh [--attach] [--base <ref>] <plan-path>
#   .agents/sandbox/run.sh --finish <sandbox>
#
#   <plan-path>  the plan to implement; copied in if it is not on the base as it is here.
#   --base       start from <ref> instead of origin's default branch (fetched first).
#   --attach     the interactive session instead of a headless run: detach with Ctrl-\,
#                re-attach with `sbx run --name <sandbox>`.
#   --finish     check a finished sandbox's work and fetch it (run.sh does this itself
#                unless you detach from an --attach session while the agent works).
#
# The sandbox is declared in sbxenv.yaml next to this file. A headless run's
# stream-json output goes to .scratch/sandbox-runs/<sandbox>.log.
#
# When the agent is done, `pnpm code-check` and `pnpm test:slow` run on a clean
# checkout of the sandbox's last commit (uncommitted work is not checked, and is
# reported), then its branches are fetched into this repo under the
# `sandbox-<sandbox>` remote. sbx also mirrors them to refs/sandboxes/<sandbox>/*,
# which survive `sbx rm --force <sandbox>`. The sandbox is kept until you remove it.
set -euo pipefail

# All in main(), so bash parses the whole script before running any of it: a run
# lasts hours, and editing or pulling this file meanwhile must not change it.
main() {
  usage() { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 2; }
  local attach=0 base="" finish=""
  while [[ "${1:-}" == --* ]]; do
    case "$1" in
      --attach) attach=1 ;;
      --base) base="${2:?--base needs a ref}"; shift ;;
      --finish) finish="${2:?--finish needs a sandbox name}"; shift ;;
      *) usage ;;
    esac
    shift
  done

  local here repo
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  repo="$(git -C "$here" rev-parse --show-toplevel)"

  if [[ -n "$finish" ]]; then
    [[ $# -eq 0 ]] || usage
    cd "$repo"
    finish_run "$repo" "$finish"
    return
  fi
  [[ $# -eq 1 ]] || usage

  # Resolved against the caller's directory, before moving to the repo root.
  local plan_abs plan_rel
  plan_abs="$(realpath -e -- "$1" 2>/dev/null)" || { echo "plan not found: $1" >&2; exit 1; }
  [[ "$plan_abs" == "$repo"/* ]] || { echo "plan must be inside the repo: $plan_abs" >&2; exit 1; }
  plan_rel="${plan_abs#"$repo"/}"
  cd "$repo"

  # The latest code: the sandbox starts from origin's default branch, as fetched now.
  git fetch --quiet origin
  base="${base:-$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null || echo origin/main)}"
  local sha
  sha="$(git rev-parse --verify --quiet "$base^{commit}")" || { echo "unknown ref: $base" >&2; exit 1; }

  # Tool versions come from the repo, so the kit never carries its own copy.
  local pnpm_version playwright_version
  pnpm_version="$(sed -nE 's/.*"packageManager": *"pnpm@([^"+]+).*/\1/p' package.json)"
  playwright_version="$(sed -nE 's/^  playwright@([0-9][^:]*):$/\1/p' pnpm-lock.yaml | head -n1)"
  [[ -n "$pnpm_version" && -n "$playwright_version" ]] || { echo "could not read pnpm/playwright versions" >&2; exit 1; }

  local slug name log
  slug="$(basename "$plan_rel" .md | tr -c 'a-zA-Z0-9\n' '-' | tr 'A-Z' 'a-z' | cut -c1-24 | sed 's/-*$//')"
  name="nanite-plan-${slug}-$(date +%m%d-%H%M%S)"
  if sbx ls 2>/dev/null | awk 'NR > 1 { print $1 }' | grep -qxF "$name"; then
    echo "a sandbox named $name already exists; try again in a second" >&2
    exit 1
  fi
  log="$(log_path "$repo" "$name")"
  mkdir -p "$(dirname "$log")"

  echo "sandbox $name: implement-plan on $base (${sha:0:7}), pnpm $pnpm_version, playwright $playwright_version"

  sbx env create --force --name "$name" \
    --env-arg pnpm="$pnpm_version" --env-arg playwright="$playwright_version" \
    "$here" >/dev/null

  # By commit, fetched from the read-only host source if the clone lacks it.
  in_sandbox "$repo" "$name" sh -c "git cat-file -e $sha 2>/dev/null || git fetch --quiet /run/sandbox/source $sha"
  in_sandbox "$repo" "$name" git checkout --quiet --detach "$sha"
  if ! git cat-file -e "$sha:$plan_rel" 2>/dev/null || ! git diff --quiet "$sha" -- "$plan_rel"; then
    echo "plan is not on $base as it is here; copying it in"
    in_sandbox "$repo" "$name" mkdir -p "$(dirname "$plan_rel")"
    sbx cp "$plan_rel" "$name:$repo/$plan_rel"
  fi
  in_sandbox "$repo" "$name" pnpm install --frozen-lockfile >/dev/null

  local prompt="${SANDBOX_PROMPT:-/implement-plan $plan_rel}"
  if (( attach )); then
    sbx run --name "$name" -w "$repo" -- "$prompt" || true
    if agent_running "$repo" "$name"; then
      echo
      echo "Detached; the agent is still working in $name."
      echo "Re-attach:      sbx run --name $name"
      echo "When it is done: $0 --finish $name"
      return
    fi
  else
    echo "log: $log"
    in_sandbox "$repo" "$name" claude -p "$prompt" --output-format stream-json --verbose >"$log" 2>&1 \
      || echo "claude exited non-zero; see $log" >&2
    tail -n 1 "$log" | jq -r '.result // empty' 2>/dev/null || true
  fi

  finish_run "$repo" "$name"
}

in_sandbox() { local repo="$1" name="$2"; shift 2; sbx exec -w "$repo" "$name" "$@"; }

log_path() { echo "$1/.scratch/sandbox-runs/$2.log"; }

agent_running() { in_sandbox "$1" "$2" pgrep -x claude >/dev/null 2>&1; }

# Our own gate, so a run's result never rests on the agent's word alone. It
# checks the last commit in a clean worktree, since that is what gets fetched.
# The sandbox has its own Docker daemon, so test:slow's Testcontainers
# (Postgres) run there too.
finish_run() {
  local repo="$1" name="$2"
  if agent_running "$repo" "$name"; then
    echo "the agent is still working in $name; finish once it is done" >&2
    exit 1
  fi

  local checks head dirty gate
  checks="$(log_path "$repo" "$name")"
  checks="${checks%.log}.checks.log"
  mkdir -p "$(dirname "$checks")"
  head="$(in_sandbox "$repo" "$name" git log -1 --format='%h %s (%D)')"
  dirty="$(in_sandbox "$repo" "$name" git status --porcelain)"
  gate="/tmp/gate-$(in_sandbox "$repo" "$name" git rev-parse --short HEAD)"

  echo
  echo "Checking the sandbox's last commit: $head"
  [[ -z "$dirty" ]] || echo "  WARN  uncommitted changes in the sandbox are not checked or fetched"
  : >"$checks"
  in_sandbox "$repo" "$name" sh -c "git worktree remove --force $gate 2>/dev/null; git worktree add --quiet --detach $gate HEAD && cd $gate && pnpm install --frozen-lockfile --prefer-offline" >>"$checks" 2>&1 \
    || { echo "  FAIL  could not set up a clean checkout (see $checks)"; gate=""; }
  if [[ -n "$gate" ]]; then
    local check
    for check in code-check test:slow; do
      if sbx exec -w "$gate" "$name" pnpm "$check" >>"$checks" 2>&1; then
        echo "  PASS  pnpm $check"
      else
        echo "  FAIL  pnpm $check   (see $checks)"
      fi
    done
    in_sandbox "$repo" "$name" git worktree remove --force "$gate" >/dev/null 2>&1 || true
  fi

  git fetch --quiet "sandbox-$name"
  echo
  echo "Branches from $name:"
  git branch -r --list "sandbox-$name/*" | grep -v '/HEAD' || true
  echo "Shell in:  sbx exec -it $name bash"
  echo "Remove:    sbx rm --force $name"
}

main "$@"
