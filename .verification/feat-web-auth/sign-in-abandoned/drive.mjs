// Drives the real identity use-cases and `sessionReducer` (@nanite/use-cases)
// on the real `createInMemoryIdentity` (@nanite/adapters), printing every
// event and the state it reduces to. Exits 1 if any scenario ends wrong.
//
// Run from the repo root of the worktree:
//   (cd packages/use-cases && node --input-type=module < ../../.verification/feat-web-auth/sign-in-abandoned/drive.mjs)
//
// Copied from identity-domain's drive.mjs. `signIn` now settles only when the
// page comes back (`identity.comeBack()`), so its scenarios step the generator
// by hand instead of draining it.
// Vite's `runnerImport` loads the TypeScript sources as the app's bundler would.
import { runnerImport } from "vite";

const repo = process.cwd().replace(/\/packages\/use-cases$/u, "");
const { module: useCases } = await runnerImport(`${repo}/packages/use-cases/index.ts`);
const { module: adapters } = await runnerImport(`${repo}/packages/adapters/index.ts`);
const {
  completeSignIn,
  initialSessionState,
  restoreSession,
  sessionReducer,
  signIn,
  signOut,
} = useCases;
const { createInMemoryIdentity } = adapters;

const alice = { id: "user-1", name: "alice" };
let failures = 0;

/** Runs one use-case, printing each event and the state it reduces to. */
async function run(label, generator, state) {
  console.log(`  ${label}`);
  let current = state;
  for (;;) {
    const step = await generator.next();
    if (step.done) {
      console.log(`    returns ${JSON.stringify(step.value)}`);
      return { state: current, result: step.value };
    }
    current = sessionReducer(current, step.value);
    console.log(`    event ${JSON.stringify(step.value)}`);
    console.log(`      → state ${JSON.stringify(current)}`);
  }
}

/** Folds one event into the state, printing both. */
function fold(state, step, label) {
  const next = sessionReducer(state, step.value);
  console.log(`  ${label} event ${JSON.stringify(step.value)}`);
  console.log(`      → state ${JSON.stringify(next)}`);
  return next;
}

/** Whether `promise` settles within 50 ms. */
async function settlesSoon(promise) {
  const timeout = new Promise((resolve) => setTimeout(() => resolve("pending"), 50));
  return (await Promise.race([promise.then(() => "settled"), timeout])) === "settled";
}

function check(what, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`  ${ok ? "OK  " : "FAIL"} ${what}: ${JSON.stringify(actual)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`);
}

async function scenario(title, body) {
  console.log(`\n## ${title}`);
  await body();
}

await scenario("Restore with no stored session", async () => {
  const identity = createInMemoryIdentity();
  const { state } = await run("restoreSession", restoreSession({ identity }), initialSessionState);
  check("status", state.status, "signedOut");
});

await scenario("Restore with alice stored", async () => {
  const identity = createInMemoryIdentity({ user: alice });
  const { state } = await run("restoreSession", restoreSession({ identity }), initialSessionState);
  check("status", state.status, "signedIn");
  check("user", state.user, alice);
});

await scenario("Sign in from /notes?x=1, then the page comes back (Back from the sign-in page)", async () => {
  const identity = createInMemoryIdentity();
  let { state } = await run("restoreSession", restoreSession({ identity }), initialSessionState);
  const signingIn = signIn({ returnTo: "/notes?x=1" }, { identity });
  state = fold(state, await signingIn.next(), "signIn");
  check("status", state.status, "redirecting");
  const pending = signingIn.next();
  check("signIn settles while the page is away", await settlesSoon(pending), false);
  check("redirects recorded by the adapter", identity.redirects, ["/notes?x=1"]);
  console.log("  identity.comeBack()");
  identity.comeBack();
  state = fold(state, await pending, "signIn");
  const end = await signingIn.next();
  console.log(`    returns ${JSON.stringify(end.value)}`);
  check("signIn done", end.done, true);
  check("status", state.status, "signedOut");
  check("state", state, { status: "signedOut" });
});

await scenario("Sign in when the redirect cannot start", async () => {
  const identity = createInMemoryIdentity({ failing: ["redirectToSignIn"] });
  let { state } = await run("restoreSession", restoreSession({ identity }), initialSessionState);
  ({ state } = await run("signIn", signIn({ returnTo: "/notes" }, { identity }), state));
  check("status", state.status, "failed");
  check("error", state.error, "Signing in didn't work. Try again.");
});

await scenario("The page comes back late, after a sign-in completed", async () => {
  const identity = createInMemoryIdentity({ callback: { user: alice, returnTo: "/notes" } });
  let state = initialSessionState;
  const signingIn = signIn({ returnTo: "/notes" }, { identity });
  state = fold(state, await signingIn.next(), "signIn");
  const pending = signingIn.next();
  ({ state } = await run("completeSignIn", completeSignIn({ identity }), state));
  console.log("  identity.comeBack()");
  identity.comeBack();
  state = fold(state, await pending, "signIn");
  check("status", state.status, "signedIn");
  check("user", state.user, alice);
});

await scenario("Callback, then restore (callback queued first)", async () => {
  const identity = createInMemoryIdentity({ callback: { user: alice, returnTo: "/notes?x=1" } });
  let { state, result } = await run("completeSignIn", completeSignIn({ identity }), initialSessionState);
  check("return path", result, "/notes?x=1");
  ({ state } = await run("restoreSession", restoreSession({ identity }), state));
  check("status", state.status, "signedIn");
  check("user", state.user, alice);
  check("adapter calls", identity.calls, ["handleSignInCallback", "storedUser"]);
});

await scenario("Restore, then callback (restore queued first)", async () => {
  const identity = createInMemoryIdentity({ callback: { user: alice, returnTo: "/notes" } });
  let { state } = await run("restoreSession", restoreSession({ identity }), initialSessionState);
  let result;
  ({ state, result } = await run("completeSignIn", completeSignIn({ identity }), state));
  check("status", state.status, "signedIn");
  check("return path", result, "/notes");
});

await scenario("Restore settles while a held callback is completing", async () => {
  const identity = createInMemoryIdentity({
    callback: { user: alice, returnTo: "/notes" },
    holding: ["handleSignInCallback"],
  });
  let state = initialSessionState;
  const callback = completeSignIn({ identity });
  const first = await callback.next();
  state = sessionReducer(state, first.value);
  console.log(`  completeSignIn event ${JSON.stringify(first.value)} → ${state.status}`);
  const pending = callback.next();
  ({ state } = await run("restoreSession (callback held)", restoreSession({ identity }), state));
  check("status while held", state.status, "completing");
  identity.release("handleSignInCallback");
  const second = await pending;
  state = sessionReducer(state, second.value);
  console.log(`  completeSignIn event ${JSON.stringify(second.value)} → ${state.status}`);
  check("status after release", state.status, "signedIn");
});

await scenario("Sign out", async () => {
  const identity = createInMemoryIdentity({ user: alice });
  let { state } = await run("restoreSession", restoreSession({ identity }), initialSessionState);
  let result;
  ({ state, result } = await run("signOut", signOut({ identity }), state));
  check("status", state.status, "signedOut");
  check("provider session ended", result, true);
  check("stored User", identity.currentUser(), undefined);
});

await scenario("Sign out when endSession fails", async () => {
  const identity = createInMemoryIdentity({ user: alice, failing: ["endSession"] });
  let { state } = await run("restoreSession", restoreSession({ identity }), initialSessionState);
  let result;
  ({ state, result } = await run("signOut", signOut({ identity }), state));
  check("status", state.status, "signedOut");
  check("error", state.error, undefined);
  check("provider session ended", result, false);
  check("stored User", identity.currentUser(), undefined);
});

await scenario("Unsafe returnTo", async () => {
  const identity = createInMemoryIdentity({ callback: { user: alice, returnTo: "https://evil.com" } });
  const signingIn = signIn({ returnTo: "//evil.com" }, { identity });
  fold(initialSessionState, await signingIn.next(), "signIn from //evil.com");
  await settlesSoon(signingIn.next());
  check("redirect's returnTo", identity.redirects, ["/"]);
  const { result } = await run("completeSignIn with returnTo https://evil.com", completeSignIn({ identity }), initialSessionState);
  check("return path", result, "/");
});

await scenario("Callback fails", async () => {
  const identity = createInMemoryIdentity();
  const { state, result } = await run("completeSignIn", completeSignIn({ identity }), initialSessionState);
  check("status", state.status, "failed");
  check("return path", result, "/");
});

await scenario("Callback fails, then restore finds nothing", async () => {
  const identity = createInMemoryIdentity();
  let { state } = await run("completeSignIn", completeSignIn({ identity }), initialSessionState);
  ({ state } = await run("restoreSession", restoreSession({ identity }), state));
  check("status", state.status, "failed");
  check("error", state.error, "Signing in didn't work. Try again.");
});

console.log(`\n${failures === 0 ? "all scenarios OK" : `${failures} check(s) FAILED`}`);
process.exitCode = failures === 0 ? 0 : 1;
