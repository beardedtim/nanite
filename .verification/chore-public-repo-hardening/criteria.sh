#!/usr/bin/env bash
# Runs the command-line checks of ACCEPTANCE.md (A1-A12) and prints what each
# shows. Run from the repo root: bash .verification/chore-public-repo-hardening/criteria.sh
# Needs node, pnpm and uv (for uvx). Touches no tracked file except A6, which
# edits ci.yml and restores it from a backup, checked with cmp.
set -u
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
script=.github/scripts/check-action-pins.mjs
section() { printf '\n===== %s =====\n' "$1"; }

section "A1 every non-local uses: is SHA-pinned with a version comment"
echo "--- unpinned or uncommented (expect nothing):"
grep -rnE --include='*.yml' --include='*.yaml' "uses:" .github | grep -vE 'uses: (\./|\$/)|@[0-9a-f]{40} # v[0-9]'
echo "--- workspace-relative ./ uses (expect nothing):"
grep -rn "uses: \./" .github/workflows .github/actions
echo "--- self-repository uses (expect 7):"
grep -rc 'uses: \$/.github/actions/setup' .github/workflows/ci.yml
for want in \
  "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1" \
  "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0" \
  "actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 # v6.1.0" \
  "pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1" \
  "zizmorcore/zizmor-action@1b4550e929643b8b26a62303c6bd64814271a4f1 # v0.9.2"; do
  printf '%s occurrences of: %s\n' "$(grep -rF "$want" .github | wc -l)" "$want"
done
echo "--- distinct refs for those actions (expect exactly the five above):"
grep -rhoE "(actions/(checkout|setup-node|cache)|pnpm/action-setup|zizmorcore/zizmor-action)@[^ ]+" .github --include='*.yml' --include='*.yaml' | sort -u

section "A2 pnpm check:actions on the repo"
pnpm -s check:actions
echo "exit=$?"

section "A3 a tag pin is caught"
cp -r .github "$tmp/gh"
sed -i '0,/actions\/checkout@[0-9a-f]\{40\}/s//actions\/checkout@v7/' "$tmp/gh/workflows/ci.yml"
grep -n "actions/checkout@v7" "$tmp/gh/workflows/ci.yml" | sed "s|$tmp|<tmp>|"
node "$script" "$tmp/gh" 2>&1 | sed "s|$tmp|<tmp>|"
echo "exit=${PIPESTATUS[0]}"

section "A4 short SHA, branch and reusable-workflow refs fail; locals, quoted SHA and comments pass"
mkdir "$tmp/cases"
cat > "$tmp/cases/cases.yml" <<'YAML'
steps:
  - uses: actions/checkout@3d3c42e
  - uses: actions/checkout@main
  - uses: org/repo/.github/workflows/x.yml@v1
  - uses: ./local
  - uses: $/local
  - uses: "actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9"
  # - uses: actions/checkout@v1
YAML
node "$script" "$tmp/cases" 2>&1 | sed "s|$tmp|<tmp>|"
echo "exit=${PIPESTATUS[0]}"

echo "--- review round 1: a CRLF file is still checked (expect 1 error, exit 1)"
mkdir "$tmp/crlf"
printf 'steps:\r\n  - uses: actions/checkout@v1\r\n' > "$tmp/crlf/crlf.yml"
node "$script" "$tmp/crlf" 2>&1 | sed "s|$tmp|<tmp>|"
echo "exit=${PIPESTATUS[0]}"
echo "--- review round 1: a directory named *.yml is skipped, not read (expect exit 0, no output)"
mkdir -p "$tmp/dirs/weird.yml"
printf 'steps:\n  - uses: ./local\n' > "$tmp/dirs/weird.yml/ok.yml"
node "$script" "$tmp/dirs" 2>&1 | sed "s|$tmp|<tmp>|"
echo "exit=${PIPESTATUS[0]}"

echo "--- review round 2: a symlinked YAML file is checked (expect 1 error, exit 1)"
mkdir "$tmp/links"
printf 'steps:\n  - uses: actions/checkout@v1\n' > "$tmp/target.txt"
ln -s "$tmp/target.txt" "$tmp/links/link.yml"
node "$script" "$tmp/links" 2>&1 | sed "s|$tmp|<tmp>|"
echo "exit=${PIPESTATUS[0]}"

section "A5 a missing directory, and a directory with no YAML, are refused"
node "$script" /nonexistent
echo "exit=$?"
mkdir "$tmp/empty"
node "$script" "$tmp/empty" 2>&1 | sed "s|$tmp|<tmp>|"
echo "exit=${PIPESTATUS[0]}"

section "A6 pnpm code-check fails on a tag pin in the real ci.yml"
cp .github/workflows/ci.yml "$tmp/ci.yml.bak"
sed -i '0,/actions\/checkout@[0-9a-f]\{40\}/s//actions\/checkout@v7/' .github/workflows/ci.yml
timeout 900 pnpm code-check > "$tmp/code-check.out" 2>&1
echo "code-check exit=$?"
grep -E "not pinned|action reference|ELIFECYCLE" "$tmp/code-check.out"
cp "$tmp/ci.yml.bak" .github/workflows/ci.yml
cmp "$tmp/ci.yml.bak" .github/workflows/ci.yml && echo "ci.yml restored, byte-identical"
git status --short .github/workflows/ci.yml

section "A7 gate needs both new jobs; every checkout drops credentials"
grep -n "needs:" .github/workflows/ci.yml
printf 'persist-credentials: false = %s, checkout steps = %s\n' \
  "$(grep -c "persist-credentials: false" .github/workflows/ci.yml)" \
  "$(grep -c "actions/checkout@" .github/workflows/ci.yml)"

section "A8 zizmor 1.33.1, offline"
timeout 300 uvx zizmor@1.33.1 --offline . 2>&1
echo "exit=$?"
echo "--- collected (-v):"
timeout 300 uvx zizmor@1.33.1 --offline -v . 2>&1 | grep -E "INFO .*completed" | sort -u

section "A9 Dependabot config"
f=.github/dependabot.yml
grep -nE "package-ecosystem: (github-actions|npm)$|/\.github/actions/\*|default-days: 7|^      (actions|npm-minor-and-patch):" "$f"
printf 'github-actions=%s npm=%s default-days-7=%s\n' \
  "$(grep -cE 'package-ecosystem: github-actions$' "$f")" \
  "$(grep -cE 'package-ecosystem: npm$' "$f")" \
  "$(grep -c 'default-days: 7' "$f")"

section "A10 minimumReleaseAge; frozen install; lockfile unchanged"
grep -n "minimumReleaseAge" pnpm-workspace.yaml
timeout 600 pnpm install --frozen-lockfile > "$tmp/install.out" 2>&1
echo "install exit=$?"
tail -3 "$tmp/install.out"
echo "--- git diff --stat pnpm-lock.yaml (expect nothing):"
git diff --stat pnpm-lock.yaml

section "A11 CODEOWNERS"
f=.github/CODEOWNERS
for re in '^package\.json +@beardedtim$' '^/pnpm-lock\.yaml +@beardedtim$' '^/SECURITY\.md +@beardedtim$' '^/package\.json'; do
  printf '%s matches: %s\n' "$(grep -cE "$re" "$f")" "$re"
done
echo "last rule line: $(grep -vE '^\s*(#|$)' "$f" | tail -1)"

section "A12 SECURITY.md"
printf 'advisory links: %s\n' "$(grep -c "security/advisories/new" SECURITY.md)"
echo "--- email-like strings (expect nothing):"
grep -E "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}" SECURITY.md
grep -n "^## " SECURITY.md
