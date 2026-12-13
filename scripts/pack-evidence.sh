#!/usr/bin/env bash
# Packs a verification evidence folder so only what a person looks at stays loose.
#
# Kept as files: visual evidence (images, videos, terminal recordings), anywhere in the folder,
# and the folder's top-level MANUAL_TEST_STEPS.md and blast-radius.html (the page the
# blast-radius skill writes). Everything else (logs, reports, reviews, scripts, nested Markdown,
# the blast-radius skill's facts.json and report.json) goes into <folder>/evidence.tar.xz.
#
# Safe to run again: new loose files are merged into the existing archive, and a file already in
# it is replaced by the loose copy. Every file is compared with its archived copy before it is
# deleted, so a failed or partial archive deletes nothing.
#
# Usage, from the repo root:
#   scripts/pack-evidence.sh .verification/<branch>     pack one folder
#   scripts/pack-evidence.sh --all                      pack every folder under .verification/
#
# To read the evidence later:
#   tar -tJf .verification/<branch>/evidence.tar.xz                              list it
#   tar -xJf .verification/<branch>/evidence.tar.xz -C .verification/<branch>    extract it
#
# Needs GNU tar and xz. `pnpm check:evidence` fails while any committed file breaks this layout.
set -euo pipefail

archive_name="evidence.tar.xz"
steps_name="MANUAL_TEST_STEPS.md"
# Keep in step with VISUAL and KEPT_AT_TOP in .github/scripts/check-evidence.mjs. The archive itself
# is kept too; loose_files never lists it.
visual='\.(png|jpe?g|gif|webp|svg|avif|webm|mp4|mov|cast)$'
kept_at_top=("$steps_name" "blast-radius.html")

usage() {
  echo "usage: scripts/pack-evidence.sh <evidence folder>... | --all" >&2
  exit 2
}

# The loose files in $1 to pack, one per line, relative to $1, sorted.
loose_files() {
  (cd "$1" && find . -type f ! -path "./$archive_name" | sed 's|^\./||' |
    grep -Eiv "$visual" | grep -vxF "${kept_at_top[@]/#/-e}" | LC_ALL=C sort) || true
}

# Puts a pointer to the archive under the first heading of the steps file, once.
note_archive() {
  local folder=$1 steps="$1/$steps_name"
  [[ -f $steps ]] || return 0
  grep -q "$archive_name" "$steps" && return 0
  local note="> The logs, reports and scripts these steps cite are packed in \`$archive_name\`. Extract them first: \`tar -xJf $folder/$archive_name -C $folder\`."
  awk -v note="$note" 'done == 0 && /^# / { print; print ""; print note; done = 1; next } { print }' \
    "$steps" >"$steps.tmp"
  mv "$steps.tmp" "$steps"
}

pack() {
  local folder=${1%/}
  [[ -d $folder ]] || { echo "not a folder: $folder" >&2; return 1; }
  local files
  files=$(loose_files "$folder")
  if [[ -z $files ]]; then
    echo "$folder: nothing to pack"
    note_archive "$folder"
    return 0
  fi

  local tmp
  tmp=$(mktemp -d -p "$work")
  mkdir "$tmp/stage"
  if [[ -f $folder/$archive_name ]]; then
    tar -xJf "$folder/$archive_name" -C "$tmp/stage"
  fi
  (cd "$folder" && printf '%s\n' "$files" | tar -cf - --verbatim-files-from -T -) |
    tar -xf - -C "$tmp/stage"

  (cd "$tmp/stage" && find . -type f | sed 's|^\./||' | LC_ALL=C sort |
    tar --owner=0 --group=0 --numeric-owner -cf - --verbatim-files-from -T -) |
    xz -9 -T1 >"$tmp/$archive_name"

  # Prove every loose file is in the new archive, byte for byte, before deleting any.
  mkdir "$tmp/check"
  tar -xJf "$tmp/$archive_name" -C "$tmp/check"
  while IFS= read -r file; do
    cmp -s "$folder/$file" "$tmp/check/$file" ||
      { echo "$folder: $file did not survive packing; nothing deleted" >&2; return 1; }
  done <<<"$files"

  mv "$tmp/$archive_name" "$folder/$archive_name"
  while IFS= read -r file; do rm -- "$folder/$file"; done <<<"$files"
  find "$folder" -mindepth 1 -type d -empty -delete
  note_archive "$folder"
  echo "$folder: packed $(printf '%s\n' "$files" | wc -l) file(s) into $archive_name ($(du -h "$folder/$archive_name" | cut -f1))"
}

[[ $# -gt 0 ]] || usage
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
if [[ $1 == --all ]]; then
  [[ $# -eq 1 ]] || usage
  shopt -s nullglob
  set -- .verification/*/
fi
for folder in "$@"; do
  pack "$folder"
done
