#!/usr/bin/env bash
# Breaks each Manifest behaviour with one deliberate bug, runs the use-case
# tests, expects them to fail, then restores the file and checks it is
# byte-identical. Run from the repo root:
#   bash .verification/feat-public-and-authed-shells/domain/red-tests.sh
set -u
dir=packages/use-cases/manifest
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
status=0

mutate() { # name file perl-substitution test-file
  local name=$1 file=$dir/$2 sub=$3 test=manifest/$4  # relative to the package, where pnpm exec runs
  cp "$file" "$tmp/backup"
  perl -0pi -e "$sub" "$file"
  if cmp -s "$file" "$tmp/backup"; then
    echo "### $name: MUTATION DID NOT APPLY"; status=1
  else
    echo "### $name"
    if timeout 300 pnpm --filter @nanite/use-cases exec vitest run --passWithNoTests=false "$test" >"$tmp/out" 2>&1; then
      echo "NOT RED: tests passed with the bug"; status=1
    else
      echo "RED as expected. Failures:"
      grep -E "^ *(FAIL|×|AssertionError|Expected|Received|[-+] )" "$tmp/out" | head -12
    fi
  fi
  cp "$tmp/backup" "$file"
  if cmp "$file" "$tmp/backup"; then echo "restored: byte-identical"; else status=1; fi
  echo
}

mutate "loadManifest: success yields no manifestLoaded" loadManifest.ts \
  's/  yield \{ type: "manifestLoaded", manifest: loaded.value \};\n//' loadManifest.test.ts
mutate "loadManifest: unauthorized gets the generic message" loadManifest.ts \
  's/return manifestSessionEndedMessage;/return manifestFailedMessage;/' loadManifest.test.ts
mutate "loadManifest: unreadable gets the Session-ended message" loadManifest.ts \
  's/    case "unavailable":\n    case "unreadable":\n/    case "unavailable":\n      return manifestFailedMessage;\n    case "unreadable":\n      return manifestSessionEndedMessage;\n/' loadManifest.test.ts
mutate "safety net: a throw or rejection escapes" reportingManifestFailures.ts \
  's/  \} catch \{\n    \/\/ Reported below.\n  \}/  } catch (error) {\n    throw error;\n  }/' loadManifest.test.ts
mutate "safety net: a throw after the failure escapes" reportingManifestFailures.ts \
  's/  \} catch \{\n    \/\/ The failure is already reported: a throw now changes nothing.\n  \}/  } catch (error) {\n    throw error;\n  }/' loadManifest.test.ts
mutate "reducer: manifestLoading keeps the held Manifest and error" manifestReducer.ts \
  's/return \{ status: "loading", manifest: undefined, error: undefined \};/return { ...state, status: "loading" };/' manifestReducer.test.ts
mutate "reducer: manifestLoaded keeps the old error" manifestReducer.ts \
  's/return \{ status: "loaded", manifest: event.manifest, error: undefined \};/return { status: "loaded", manifest: event.manifest, error: state.error };/' manifestReducer.test.ts
mutate "reducer: manifestFailed keeps the held Manifest" manifestReducer.ts \
  's/return \{ status: "failed", manifest: undefined, error: event.message \};/return { status: "failed", manifest: state.manifest, error: event.message };/' manifestReducer.test.ts
mutate "reducer: initial state is loading" manifestReducer.ts \
  's/status: "idle",/status: "loading",/' manifestReducer.test.ts
mutate "reducer: unknown event resets state" manifestReducer.ts \
  's/event satisfies never;\n      return state;/event satisfies never;\n      return initialManifestState;/' manifestReducer.test.ts

echo "script exit=$status"
exit $status
