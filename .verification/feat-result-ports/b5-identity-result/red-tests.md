# Red tests: b5-identity-result

Each behaviour was broken with one deliberate bug (applied by
`red.sh`: back up the file, replace one exact snippet, run the named Vitest
files, restore from the backup, `cmp` against it). Excerpts are the failing
test names and first assertion lines. Every restore was byte-identical.

Two runs were redone: the first "OIDC redirect" run hit a Vitest browser start
timeout ("iframe did not become ready within 60000ms", no tests ran), and the
first "synchronous throw" bug left the call inside `try`, so it broke nothing
(43 passed). Both are shown below with their corrected runs only.

### restoreSession reports an err itself
Bug: `packages/use-cases/identity/restoreSession.ts`: replaced `  if (!stored.ok) {` with `  if (!stored.ok && false) {`
```
     × reports a failure instead of throwing when the session cannot be read 4ms
     × reports the failure itself when every port returns an error 4ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'noSessionFound' } ] to strictly equal [ { type: 'sessionFailed', …(1) } ]
AssertionError: expected [ { type: 'noSessionFound' } ] to strictly equal [ { type: 'sessionFailed', …(1) } ]
      Tests  2 failed | 69 passed (71)
```
Restore: cmp against backup: identical

### signIn reports an err itself
Bug: `packages/use-cases/identity/signIn.ts`: replaced `  if (!redirect.ok) {` with `  if (!redirect.ok && false) {`
```
     × reports a failure instead of throwing when the redirect fails 4ms
     × reports the failure itself when every port returns an error 4ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'signInStarted' }, …(1) ] to strictly equal [ { type: 'signInStarted' }, …(1) ]
AssertionError: expected [ { type: 'signInStarted' }, …(1) ] to strictly equal [ { type: 'signInStarted' }, …(1) ]
      Tests  2 failed | 69 passed (71)
```
Restore: cmp against backup: identical

### completeSignIn reports an err itself
Bug: `packages/use-cases/identity/completeSignIn.ts`: replaced `  if (!callback.ok) {
    yield { type: "sessionFailed", message: unexpectedSessionFailure };
    return homePath;
  }` with `  if (!callback.ok) {
    return homePath;
  }`
```
     × reports a failure, and returns /, when the URL holds no callback 5ms
     × reports a failure, and returns /, when the provider can't be reached 1ms
     × reports the failure itself when every port returns an error 5ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'signInCompleting' } ] to strictly equal [ { type: 'signInCompleting' }, …(1) ]
AssertionError: expected [ { type: 'signInCompleting' } ] to strictly equal [ { type: 'signInCompleting' }, …(1) ]
AssertionError: expected [ { type: 'signInCompleting' } ] to strictly equal [ { type: 'signInCompleting' }, …(1) ]
      Tests  3 failed | 68 passed (71)
```
Restore: cmp against backup: identical

### signOut yields signedOut before endSession (R1)
Bug: `packages/use-cases/identity/signOut.ts`: replaced `  yield { type: "signedOut" };
  const ended = await ports.identity.endSession();` with `  const ended = await ports.identity.endSession();
  yield { type: "signedOut" };`
```
     × ends with a failure event, not a throw, when every port throws 5ms
     × reports signed out before the provider answers, which may never happen 5006ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'sessionFailed', …(1) } ] to strictly equal [ { type: 'signedOut' }, …(1) ]
TestTimeoutError: Test timed out in 5000ms.
      Tests  2 failed | 69 passed (71)
```
Restore: cmp against backup: identical

### signOut yields signOutIncomplete on err
Bug: `packages/use-cases/identity/signOut.ts`: replaced `  if (!ended.ok) {` with `  if (!ended.ok && false) {`
```
     × reports signed out, then incomplete, when the provider cannot end its session 4ms
     × reports the failure itself when every port returns an error 4ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'signedOut' } ] to strictly equal [ { type: 'signedOut' }, …(1) ]
AssertionError: expected [ { type: 'signedOut' } ] to strictly equal [ { type: 'signedOut' }, …(1) ]
      Tests  2 failed | 69 passed (71)
```
Restore: cmp against backup: identical

### toSignedInUser answers unreadable
Bug: `packages/adapters/oidc/toSignedInUser.ts`: replaced `      kind: "unreadable",` with `      kind: "rejected",`
```
       × answers unreadable when the stored User has no subject 148ms
       × answers unreadable when the callback's User has no subject 70ms
     × answers unreadable for a profile whose sub is missing 173ms
     × answers unreadable for a profile whose sub is empty 68ms
     × answers unreadable for a profile whose sub is not a string 67ms
     × answers unreadable for a profile that is undefined 50ms
     × answers unreadable for a profile that is null 51ms
     × answers unreadable for a profile that is a string 48ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 8 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
```
Restore: cmp against backup: identical

### OIDC callback: ErrorResponse is rejected
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `    error instanceof ErrorResponse ||` with `    false ||`
```
       × answers rejected when the provider refused the code 128ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
      Tests  1 failed | 42 passed (43)
```
Restore: cmp against backup: identical

### OIDC callback: missing or unknown state is rejected
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `    (error instanceof Error && callbackStateFailures.has(error.message));` with `    false;`
```
     × answers rejected when the URL holds no callback 166ms
     × answers rejected when the URL answers a sign-in that never started here 53ms
       × answers rejected when the URL holds no callback 187ms
       × answers rejected when no sign-in started here 61ms
       × answers rejected when the state does not match 47ms
       × answers rejected when the callback has no code 50ms
       × fails both calls alike, asking once, when the callback fails 52ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 7 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
[2m      "detail": "Error: No state in response",[22m
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
[2m      "detail": "Error: No matching state found in storage",[22m
```
Restore: cmp against backup: identical

### OIDC callback: network failure is unavailable, not rejected
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `  return refused
    ? { kind: "rejected", detail: detailOf(error) }
    : unavailable(error);` with `  return { kind: "rejected", detail: detailOf(error) };`
```
       × answers unavailable when the provider can't be reached 155ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
[2m      "detail": "TypeError: Failed to fetch",[22m
      Tests  1 failed | 42 passed (43)
```
Restore: cmp against backup: identical

### OIDC storedUser: getUser failure is an err, not a rejection
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `      const user = await attempt(() => manager.getUser());` with `      const user = ok(await manager.getUser());`
```
       × answers unavailable when the stored session can't be read 128ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: promise rejected "DOMException{}" instead of resolving
Caused by: SecurityError: blocked
Serialized Error: { code: 18, INDEX_SIZE_ERR: 1, DOMSTRING_SIZE_ERR: 2, HIERARCHY_REQUEST_ERR: 3, WRONG_DOCUMENT_ERR: 4, INVALID_CHARACTER_ERR: 5, NO_DATA_ALLOWED_ERR: 6, NO_MODIFICATION_ALLOWED_ERR: 7, NOT_FOUND_ERR: 8, NOT_SUPPORTED_ERR: 9, INUSE_ATTRIBUTE_ERR: 10, INVALID_STATE_ERR: 11, SYNTAX_ERR: 12, INVALID_MODIFICATION_ERR: 13, NAMESPACE_ERR: 14, INVALID_ACCESS_ERR: 15, VALIDATION_ERR: 16, TYPE_MISMATCH_ERR: 17, SECURITY_ERR: 18, NETWORK_ERR: 19, ABORT_ERR: 20, URL_MISMATCH_ERR: 21, QUOTA_EXCEEDED_ERR: 22, TIMEOUT_ERR: 23, INVALID_NODE_TYPE_ERR: 24, DATA_CLONE_ERR: 25 }
      Tests  1 failed | 42 passed (43)
```
Restore: cmp against backup: identical

### OIDC endSession: removes the User even when sign-out fails
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `      const signedOut = await attempt(() => manager.signoutRedirect());` with `      const signedOut = await attempt(() => manager.signoutRedirect());
      if (!signedOut.ok) {
        return signedOut;
      }`
```
       × removes the User, then answers unavailable, when the provider sign-out fails 127ms
       × removes the User even when the sign-out throws before it starts 54ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ 'signoutRedirect' ] to include 'removeUser'
AssertionError: expected { …(2) } to be null
      Tests  2 failed | 41 passed (43)
```
Restore: cmp against backup: identical

### OIDC endSession: a failed removeUser is an err
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `      return signedOut.ok ? removed : signedOut;` with `      return signedOut.ok ? removed : ok();`
```
     × clears the session, then answers unavailable, when the provider can't be reached to sign out 210ms
       × removes the User, then answers unavailable, when the provider sign-out fails 229ms
       × removes the User even when the sign-out throws before it starts 61ms
       × answers unavailable when the User can't be removed 48ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { ok: true, value: undefined } to strictly equal { ok: false, error: { …(2) } }
AssertionError: expected { ok: true, value: undefined } to strictly equal { ok: false, error: { …(2) } }
AssertionError: expected { ok: true, value: undefined } to strictly equal { ok: false, error: { …(2) } }
AssertionError: expected { ok: true, value: undefined } to strictly equal { ok: false, error: { …(2) } }
      Tests  4 failed | 39 passed (43)
```
Restore: cmp against backup: identical

### in-memory: failing methods answer unavailable
Bug: `packages/adapters/memory/inMemoryIdentity.ts`: replaced `    return failing.has(method)` with `    return false`
```
     × clears the stored session, then answers unavailable, when ending it fails 150ms
     × answers unavailable for storedUser when told to fail 60ms
     × answers unavailable for redirectToSignIn when told to fail 15055ms
     × answers unavailable for handleSignInCallback when told to fail 88ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { ok: true, value: undefined } to strictly equal { ok: false, error: { …(2) } }
AssertionError: expected { ok: true, …(1) } to strictly equal { ok: false, error: { …(2) } }
TestTimeoutError: Test timed out in 15000ms.
AssertionError: expected { ok: true, value: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
      Tests  4 failed | 15 passed (19)
```
Restore: cmp against backup: identical

### in-memory: no callback answers rejected
Bug: `packages/adapters/memory/inMemoryIdentity.ts`: replaced `          kind: "rejected",` with `          kind: "unavailable",`
```
     × answers rejected for the callback when none is queued, storing nothing 133ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
      Tests  1 failed | 18 passed (19)
```
Restore: cmp against backup: identical

### in-memory: endSession clears before it answers err
Bug: `packages/adapters/memory/inMemoryIdentity.ts`: replaced `      stored = undefined;
      return failure("endSession");` with `      const failed = failure("endSession");
      if (!failed.ok) {
        return failed;
      }
      stored = undefined;
      return failed;`
```
     × clears the stored session, then answers unavailable, when ending it fails 118ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { ok: true, …(1) } to strictly equal { ok: true, value: undefined }
      Tests  1 failed | 18 passed (19)
```
Restore: cmp against backup: identical

### OIDC redirect: failure is an err
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `      attempt(() => manager.signinRedirect({ state: returnTo })),` with `      manager.signinRedirect({ state: returnTo }).then(() => ok()),`
```
       × answers unavailable when the redirect can't start 171ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: promise rejected "TypeError: Failed to fetch" instead of resolving
Caused by: TypeError: Failed to fetch
      Tests  1 failed | 25 passed (26)
```
Restore: cmp against backup: identical

### OIDC endSession: a synchronous throw is caught
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `  try {
    return ok(await call());` with `  const pending = call();
  try {
    return ok(await pending);`
```
       × removes the User even when the sign-out throws before it starts 164ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: promise rejected "Error: broken before the promise" instead of resolving
Caused by: Error: broken before the promise
      Tests  1 failed | 25 passed (26)
```
Restore: cmp against backup: identical


## Re-runs after the lint fixes

The sync-throw test moved to `oidcIdentityErrors.test.ts` (the throwing
`signoutRedirect` is now an override in the test, not a fake option), and
`neverThrows.test.ts` and `testPorts.ts` were reshaped for lint. These were
re-run red after that.

### OIDC endSession: a synchronous throw is caught (re-run after the split)
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `  try {
    return ok(await call());` with `  const pending = call();
  try {
    return ok(await pending);`
```
       × removes the User even when the sign-out throws before it starts 147ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: promise rejected "Error: broken before the promise" instead of resolving
Caused by: Error: broken before the promise
      Tests  1 failed | 13 passed (14)
```
Restore: cmp against backup: identical

### signOut yields signedOut before endSession (R1) (re-run after neverThrows became objects)
Bug: `packages/use-cases/identity/signOut.ts`: replaced `  yield { type: "signedOut" };
  const ended = await ports.identity.endSession();` with `  const ended = await ports.identity.endSession();
  yield { type: "signedOut" };`
```
     × ends with a failure event, not a throw, when every port throws 4ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'sessionFailed', …(1) } ] to strictly equal [ { type: 'signedOut' }, …(1) ]
      Tests  1 failed | 15 passed (16)
```
Restore: cmp against backup: identical

### signOut yields signOutIncomplete on err (re-run after testPorts dropped async)
Bug: `packages/use-cases/identity/signOut.ts`: replaced `  if (!ended.ok) {` with `  if (!ended.ok && false) {`
```
     × reports the failure itself when every port returns an error 5ms
     × reports signed out, then incomplete, when the provider cannot end its session 4ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'signedOut' } ] to strictly equal [ { type: 'signedOut' }, …(1) ]
AssertionError: expected [ { type: 'signedOut' } ] to strictly equal [ { type: 'signedOut' }, …(1) ]
      Tests  2 failed | 69 passed (71)
```
Restore: cmp against backup: identical


## Review round 1


## Review round 1

### OIDC endSession: when both fail, the removal's failure is answered
Bug: `packages/adapters/oidc/oidcIdentity.ts`: replaced `return removed.ok ? signedOut : removed;` with `return signedOut.ok ? removed : signedOut;` (the old code)
```
       × answers the removal's failure when both the sign-out and the removal fail 126ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
[32m-     "detail": "SecurityError: blocked",[39m
[31m+     "detail": "TypeError: Failed to fetch",[39m
    171|         error: { kind: "unavailable", detail: "SecurityError: blocked"…
      Tests  1 failed | 14 passed (15)
```
Restore: cmp against backup: identical
