import subprocess, shutil, filecmp, sys, os, re
root='/home/mothew/Projects/nanite/.worktrees/web-wiring'
app=root+'/apps/web'
out=open(root+'/.verification/feat-web-auth/web-wiring/red-runs.log','w')
bugs=[
 ("1 Sign in returns to the page and query","apps/web/src/shell/Shell.tsx",
  'return search === "" ? location : `${location}?${search}`;','return location;',
  "leaves for the sign-in page"),
 ("2 Back from the sign-in page offers Sign in","apps/web/src/state/SessionStateProvider.tsx",
  'void run(() => signIn({ returnTo }, ports));',
  'const events = signIn({ returnTo }, ports); void events.next().then((step) => { if (step.done !== true) { dispatch(step.value); } });',
  "comes Back from the sign-in page"),
 ("3 Callback replaces its URL in history","apps/web/src/screens/auth-callback/AuthCallbackScreen.tsx",
  'navigate(returnTo, { replace: true });','navigate(returnTo);',
  "finishes signing in at the callback"),
 ("4 Callback shows Signing in... while it works","apps/web/src/screens/auth-callback/AuthCallbackScreen.tsx",
  'return <p role="status">Signing in…</p>;','return null;',
  "finishes signing in at the callback"),
 ("5 Callback handled once under StrictMode","apps/web/src/screens/auth-callback/AuthCallbackScreen.tsx",
  '    if (started.current) {\n      return;\n    }\n    started.current = true;\n    void completeSignIn()','    void completeSignIn()',
  "finishes signing in at the callback"),
 ("6 Restore before callback still ends signed in","apps/web/src/screens/auth-callback/AuthCallbackScreen.tsx",
  '    if (started.current) {\n      return;\n    }','    if (started.current || state.status !== "checking") {\n      return;\n    }',
  "stored Session was read before the callback"),
 ("7 Unsafe return path goes home","packages/use-cases/identity/safeReturnTo.ts",
  None,None,"return path is unsafe"),
 ("8 Failed callback says so and links home","apps/web/src/screens/auth-callback/AuthCallbackScreen.tsx",
  'const signedIn = returnTo !== undefined && state.status === "signedIn";','const signedIn = returnTo !== undefined;',
  "when the callback fails"),
 ("9 Stored Session shown on open","apps/web/src/state/SessionStateProvider.tsx",
  'void run(() => restoreSession(ports));','',
  "shows who the User is signed in as"),
 ("10 Sign out ends the Session","apps/web/src/state/SessionStateProvider.tsx",
  'void run(() => signOut(ports));','',
  "once the Session has ended"),
 ("11 Failed sign-out shows no error","apps/web/src/state/SessionStateProvider.tsx",
  'void run(() => signOut(ports));',
  'void run(() => signOut(ports)).then((ended) => { if (!ended) { dispatch({ type: "sessionFailed", message: "Signing out didn\'t work." }); } });',
  "even when the provider cannot be reached"),
 ("12 Sign in from the failed callback page comes back Home","apps/web/src/shell/Shell.tsx",
  '  if (location === authCallbackPath) {\n    return "/";\n  }\n','',
  "signs in again from the failed callback page"),
 ("13 A used callback with a stored User goes Home signed in","apps/web/src/screens/auth-callback/AuthCallbackScreen.tsx",
  'const signedIn = returnTo !== undefined && state.status === "signedIn";',
  'const signedIn = returnTo !== undefined && returnTo !== "/" && state.status === "signedIn";',
  "used callback is opened again"),
]
for name,f,old,new,test in bugs:
    p=root+'/'+f
    bak=p+'.bak'
    shutil.copy2(p,bak)
    import hashlib
    before=hashlib.sha256(open(p,'rb').read()).hexdigest()
    s=open(p).read()
    if old is None:
        # safeReturnTo: make it return the path unchanged
        m=re.search(r'export function safeReturnTo\([^)]*\)[^{]*\{', s)
        s=s[:m.end()]+'\n  return path;\n'+s[m.end():]
        bugdesc='safeReturnTo returns its input unchanged (early `return path;`)'
    else:
        assert s.count(old)==1,(name,old)
        s=s.replace(old,new)
        bugdesc=f'replace `{old}` with `{new}`'
    open(p,'w').write(s)
    r=subprocess.run(['timeout','300','pnpm','exec','vitest','run','test/signing-in.test.tsx','-t',test],cwd=app,capture_output=True,text=True)
    shutil.copy2(bak,p); os.remove(bak)
    # cmp vs git HEAD-free: compare to backup was done by copy; verify identical by re-reading
    after=hashlib.sha256(open(p,'rb').read()).hexdigest()
    same='byte-identical (sha256 '+after[:16]+')' if before==after else 'DIFFERENT'
    o=r.stdout+r.stderr
    out.write(f'\n===== {name}\nfile: {f}\nbug: {bugdesc}\ntest filter: {test}\nexit={r.returncode}\nrestore: {same}\n')
    lines=[l for l in o.splitlines() if re.search(r'(FAIL|×|✓|Error|Expected|Received|expected|Tests )',l)]
    out.write('\n'.join(lines[:25])+'\n')
    out.flush()
    print(name,'exit',r.returncode)
out.close()
