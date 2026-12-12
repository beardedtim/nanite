#!/usr/bin/env bash
# Adds temporary probe files, runs `pnpm check:deps`, prints the rule names it
# reports and its exit code, then removes the files (and any folder it had to
# create) and checks that `git status` is what it was before.
#
# Usage: probe.sh [--lint] [--link LINK TARGET] FILE CONTENT [FILE CONTENT ...]
#   FILE     a path from the repo root that must not exist yet
#   CONTENT  the file's text; `\n` becomes a newline
#   --lint   also run `biome lint` on the probe files and print the rules it names
#   --link   first create a temporary symlink LINK -> TARGET (LINK must not exist;
#            TARGET is made absolute), for example to make a package see @types/react
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2

lint=0 link="" link_target=""
while [[ ${1:-} == --* ]]; do
  case $1 in
  --lint)
    lint=1
    shift
    ;;
  --link)
    link=$2 link_target=$(realpath -- "$3")
    shift 3
    ;;
  *)
    echo "unknown option: $1" >&2
    exit 2
    ;;
  esac
done
if (($# == 0 || $# % 2 != 0)); then
  echo "usage: probe.sh [--lint] FILE CONTENT [FILE CONTENT ...]" >&2
  exit 2
fi

before=$(git status --porcelain=v1 --untracked-files=all)
files=()
made_dirs=()

cleanup() {
  for f in "${files[@]}"; do rm -f -- "$f"; done
  [[ -n $link && -L $link ]] && rm -f -- "$link"
  # Deepest first, so a nested folder goes before its parent.
  for ((i = ${#made_dirs[@]} - 1; i >= 0; i--)); do rmdir -- "${made_dirs[i]}" 2>/dev/null; done
}
trap cleanup EXIT

# Creates every missing folder above $1, recording each so cleanup removes only those.
make_parents() {
  local dir missing=() d
  dir=$(dirname -- "$1")
  while [[ ! -d $dir ]]; do
    missing=("$dir" "${missing[@]}")
    dir=$(dirname -- "$dir")
  done
  for d in "${missing[@]}"; do mkdir -- "$d" && made_dirs+=("$d"); done
}

if [[ -n $link ]]; then
  if [[ -e $link || -L $link ]]; then
    echo "probe link already exists: $link" >&2
    exit 2
  fi
  make_parents "$link"
  ln -s -- "$link_target" "$link"
  echo "link: $link -> $link_target"
fi

while (($# > 0)); do
  file=$1 content=$2
  shift 2
  if [[ -e $file ]]; then
    echo "probe file already exists: $file" >&2
    exit 2
  fi
  make_parents "$file"
  printf '%b\n' "$content" >"$file"
  files+=("$file")
  echo "probe: $file"
  sed 's/^/  | /' "$file"
done

out=$(timeout 120 pnpm --silent check:deps 2>&1)
code=$?
echo "check:deps exit=$code"
echo "$out" | grep -E '^\s*(error|warn|info) ' | sed 's/^\s*/  /'
echo "$out" | grep -E 'dependency violations|modules,' | sed 's/^\s*/  /'
rules=$(echo "$out" | sed -nE 's/^\s*(error|warn|info) ([a-z0-9-]+):.*/\2/p' | sort -u | tr '\n' ' ')
echo "rules seen: ${rules:-(none)}"

if ((lint)); then
  lint_out=$(timeout 120 npx biome lint "${files[@]}" 2>&1)
  lint_code=$?
  echo "biome lint exit=$lint_code"
  lint_rules=$(echo "$lint_out" | grep -oE 'lint/[A-Za-z]+/[A-Za-z-]+' | sort -u | tr '\n' ' ')
  echo "biome rules seen: ${lint_rules:-(none)}"
fi

cleanup
trap - EXIT
after=$(git status --porcelain=v1 --untracked-files=all)
leftover=0
for f in "${files[@]}"; do [[ -e $f ]] && leftover=1; done
for d in "${made_dirs[@]}"; do [[ -e $d ]] && leftover=1; done
[[ -n $link && ( -e $link || -L $link ) ]] && leftover=1
if [[ $before == "$after" && $leftover == 0 ]]; then
  echo "tree restored: git status unchanged, probe files${link:+ and link} gone"
else
  echo "TREE NOT RESTORED" >&2
  diff <(echo "$before") <(echo "$after") >&2
  exit 3
fi
