# Red tests: account-feature

Each bug was planted in a copy-backed file, `vitest run account/account.test.tsx` was run from `packages/features`, then the file was restored from the backup and compared byte for byte (Python `filecmp.cmp(shallow=False)`).

## checking renders nothing

- Bug: `Account.tsx`: replace

```
    case "checking":
    case "completing":
      return null;
    case "signedOut":
```

  with

```
    case "completing":
      return null;
    case "checking":
    case "signedOut":
```

- Exit code: 1
- Failure excerpt:

```
     × offers nothing while checking 15176ms
 FAIL  |chromium| account/account.test.tsx > Account > offers nothing while checking
Error: expect(element).not.toBeInTheDocument()
Caused by: Error: Matcher did not succeed in time.
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## completing renders nothing

- Bug: `Account.tsx`: replace

```
    case "checking":
    case "completing":
      return null;
    case "signedOut":
```

  with

```
    case "checking":
      return null;
    case "completing":
    case "signedOut":
```

- Exit code: 1
- Failure excerpt:

```
     × offers nothing while completing 15034ms
 FAIL  |chromium| account/account.test.tsx > Account > offers nothing while completing
Error: expect(element).not.toBeInTheDocument()
Caused by: Error: Matcher did not succeed in time.
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## Sign in reaches signIn

- Bug: `Account.tsx`: replace

```
<AccountGroup>
          <Button onClick={signIn}
```

  with

```
<AccountGroup>
          <Button onClick={signOut}
```

- Exit code: 1
- Failure excerpt:

```
     × offers to sign in when the User is signed out 244ms
 FAIL  |chromium| account/account.test.tsx > Account > offers to sign in when the User is signed out
AssertionError: expected [ 'signOut' ] to strictly equal [ 'signIn' ]
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## redirecting button is disabled

- Bug: `Account.tsx`: replace

```
<Button disabled size="sm"
```

  with

```
<Button size="sm"
```

- Exit code: 1
- Failure excerpt:

```
     × shows a disabled button while it leaves to sign in 14991ms
 FAIL  |chromium| account/account.test.tsx > Account > shows a disabled button while it leaves to sign in
Error: expect(element).toBeDisabled()
Caused by: Error: Matcher did not succeed in time.
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## signed-in name shown

- Bug: `Account.tsx`: replace

```
            {userName || fallbackName}

```

  with

```
            {fallbackName}

```

- Exit code: 1
- Failure excerpt:

```
     × shows who is signed in, and signs them out 14985ms
 FAIL  |chromium| account/account.test.tsx > Account > shows who is signed in, and signs them out
VitestBrowserElementError: Cannot find element with locator: page.getByRole('group', { name: 'Account' }).getByText('alice')
Caused by: Error: Matcher did not succeed in time.
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## Sign out reaches signOut

- Bug: `Account.tsx`: replace

```
<Button onClick={signOut}
```

  with

```
<Button onClick={signIn}
```

- Exit code: 1
- Failure excerpt:

```
     × shows who is signed in, and signs them out 170ms
 FAIL  |chromium| account/account.test.tsx > Account > shows who is signed in, and signs them out
AssertionError: expected [ 'signIn' ] to strictly equal [ 'signOut' ]
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## failed shows the error in an alert

- Bug: `Account.tsx`: replace

```
<Alert.Title>{error || fallbackError}</Alert.Title>
```

  with

```
<Alert.Title>Error</Alert.Title>
```

- Exit code: 1
- Failure excerpt:

```
     × shows what went wrong, and lets the User try again 14993ms
     × still says what went wrong when the error is undefined 14951ms
     × still says what went wrong when the error is "" 14949ms
 FAIL  |chromium| account/account.test.tsx > Account > shows what went wrong, and lets the User try again
Error: expect(element).toHaveTextContent()
Caused by: Error: Matcher did not succeed in time.
      Tests  3 failed | 8 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## failed retry reaches signIn

- Bug: `Account.tsx`: replace

```
</Alert.Root>
          <Button onClick={signIn}
```

  with

```
</Alert.Root>
          <Button onClick={signOut}
```

- Exit code: 1
- Failure excerpt:

```
     × shows what went wrong, and lets the User try again 175ms
 FAIL  |chromium| account/account.test.tsx > Account > shows what went wrong, and lets the User try again
AssertionError: expected [ 'signOut' ] to strictly equal [ 'signIn' ]
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## error falls back when missing

- Bug: `Account.tsx`: replace

```
<Alert.Title>{error || fallbackError}</Alert.Title>
```

  with

```
<Alert.Title>{error}</Alert.Title>
```

- Exit code: 1
- Failure excerpt:

```
     × still says what went wrong when the error is undefined 15075ms
     × still says what went wrong when the error is "" 14956ms
 FAIL  |chromium| account/account.test.tsx > Account > still says what went wrong when the error is undefined
 FAIL  |chromium| account/account.test.tsx > Account > still says what went wrong when the error is ""
Error: expect(element).toHaveTextContent()
Caused by: Error: Matcher did not succeed in time.
      Tests  2 failed | 9 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## error falls back when empty

- Bug: `Account.tsx`: replace

```
<Alert.Title>{error || fallbackError}</Alert.Title>
```

  with

```
<Alert.Title>{error ?? fallbackError}</Alert.Title>
```

- Exit code: 1
- Failure excerpt:

```
     × still says what went wrong when the error is "" 14986ms
 FAIL  |chromium| account/account.test.tsx > Account > still says what went wrong when the error is ""
Error: expect(element).toHaveTextContent()
Caused by: Error: Matcher did not succeed in time.
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## name falls back when missing

- Bug: `Account.tsx`: replace

```
            {userName || fallbackName}

```

  with

```
            {userName}

```

- Exit code: 1
- Failure excerpt:

```
     × still says the User is signed in when the name is undefined 15005ms
     × still says the User is signed in when the name is "" 14952ms
 FAIL  |chromium| account/account.test.tsx > Account > still says the User is signed in when the name is undefined
 FAIL  |chromium| account/account.test.tsx > Account > still says the User is signed in when the name is ""
VitestBrowserElementError: Cannot find element with locator: page.getByRole('group', { name: 'Account' }).getByText('Signed in')
Caused by: Error: Matcher did not succeed in time.
      Tests  2 failed | 9 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## name falls back when empty

- Bug: `Account.tsx`: replace

```
            {userName || fallbackName}

```

  with

```
            {userName ?? fallbackName}

```

- Exit code: 1
- Failure excerpt:

```
     × still says the User is signed in when the name is "" 14994ms
 FAIL  |chromium| account/account.test.tsx > Account > still says the User is signed in when the name is ""
Error: expect.poll() function didn't resolve in time.
Caused by: Error: Matcher did not succeed in time.
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True

## missing provider throws

- Bug: `AccountContext.ts`: replace

```
    throw new Error(
      "useAccount must be used inside a <AccountContext> provider",
    );
```

  with

```
    return { status: "checking", userName: undefined, error: undefined, signIn: () => undefined, signOut: () => undefined };
```

- Exit code: 1
- Failure excerpt:

```
     × fails loudly without a provider 112ms
 FAIL  |chromium| account/account.test.tsx > Account > fails loudly without a provider
AssertionError: promise resolved "{ container: <div …(1)></div>, …(13) }" instead of rejecting
      Tests  1 failed | 10 passed (11)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
```

- Restored, `cmp` against backup identical: True
