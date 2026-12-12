# Red tests: Manifest domain

Each new behaviour was broken with one deliberate bug, its tests ran and failed, and the file was
restored and checked byte-identical with `cmp`. The script that does all of it is `red-tests.sh`
(run from the repo root); its full output is `red-tests.log` (script exit=0).

| Bug (file)                                                              | Test(s) that went red                                                     | Restore     |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------- |
| success yields no `manifestLoaded` (`loadManifest.ts`)                  | `reports loading, then the Manifest, and returns it`                      | identical   |
| `unauthorized` mapped to the generic message (`loadManifest.ts`)        | `... when the API is unauthorized`, `exports the messages it reports`     | identical   |
| `unreadable` mapped to the Session-ended message (`loadManifest.ts`)    | `... when the API is unreadable`                                          | identical   |
| safety net rethrows (`reportingManifestFailures.ts`)                    | `... API that throws`, `... API that rejects`, both `reportingManifestFailures` tests | identical |
| second throw escapes (`reportingManifestFailures.ts`)                   | `keeps its fallback when something goes wrong after the failure is reported` | identical |
| `manifestLoading` keeps Manifest/error (`manifestReducer.ts`)           | `is loading from loaded ...`, `is loading from failed ...`                | identical   |
| `manifestLoaded` keeps old error (`manifestReducer.ts`)                 | `is loaded with the new Manifest from failed, with no error`              | identical   |
| `manifestFailed` keeps held Manifest (`manifestReducer.ts`)             | `is failed with the message from loaded, dropping any Manifest`           | identical   |
| initial state `loading` (`manifestReducer.ts`)                          | `starts idle, with no Manifest and no error`                              | identical   |
| unknown event resets state (`manifestReducer.ts`)                       | `leaves state alone for an event it does not know`                        | identical   |

Failure excerpt (unauthorized mapping):

```
AssertionError: expected [ { type: 'manifestLoading' }, …(1) ] to strictly equal [ ... ]
-     "message": "Your Session has ended. Sign out, then sign in again.",
+     "message": "Could not load the app. Check your connection, then try again.",
```
