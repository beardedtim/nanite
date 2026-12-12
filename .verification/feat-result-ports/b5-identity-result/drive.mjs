// Drives the real identity use-cases and `sessionReducer` (@nanite/use-cases)
// on the real `createInMemoryIdentity` (@nanite/adapters), printing what each
// port call answers, every event, and the state it reduces to. Exits 1 if
// any scenario ends wrong.
//
// Run from the worktree root:
//   (cd packages/use-cases && node --input-type=module < ../../.verification/feat-result-ports/b5-identity-result/drive.mjs)
//
// Vite's `runnerImport` loads the TypeScript sources as the app's bundler would.
import { runnerImport } from "vite";

const repo = process.cwd().replace(/\/packages\/use-cases$/u, "");
const { module: useCases } = await runnerImport(
  `${repo}/packages/use-cases/index.ts`,
);
const { module: adapters } = await runnerImport(
  `${repo}/packages/adapters/index.ts`,
);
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
const signedInState = { status: "signedIn", user: alice, error: undefined };
let failures = 0;

function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failures += 1;
  }
  console.log(
    `    ${ok ? "OK  " : "FAIL"} ${label}: ${JSON.stringify(actual)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`,
  );
}

/** Runs one use-case to the end, printing each event and the state after it. */
async function run(label, generator, state) {
  console.log(`  ${label}`);
  const events = [];
  let current = state;
  for (;;) {
    const step = await generator.next();
    if (step.done) {
      console.log(`    returns ${JSON.stringify(step.value)}`);
      return { events, state: current, result: step.value };
    }
    events.push(step.value.type);
    current = sessionReducer(current, step.value);
    console.log(
      `    event ${JSON.stringify(step.value)} -> state ${current.status}${current.error === undefined ? "" : ` "${current.error}"`}`,
    );
  }
}

console.log("1. The in-memory adapter answers errors as values, by kind");
{
  const failing = createInMemoryIdentity({
    user: alice,
    failing: ["storedUser", "redirectToSignIn", "endSession"],
  });
  check("storedUser (told to fail)", await failing.storedUser(), {
    ok: false,
    error: {
      kind: "unavailable",
      detail: "storedUser failed (in-memory identity told to fail)",
    },
  });
  check(
    "handleSignInCallback (no callback in the URL)",
    await createInMemoryIdentity().handleSignInCallback(),
    {
      ok: false,
      error: { kind: "rejected", detail: "No sign-in callback in this URL." },
    },
  );
  check("endSession (told to fail)", (await failing.endSession()).ok, false);
  check("stored User after the failed endSession", failing.currentUser(), undefined);
}

console.log("2. Signing out when the provider can't end its session");
{
  const identity = createInMemoryIdentity({ user: alice, failing: ["endSession"] });
  const { events, state, result } = await run(
    "signOut",
    signOut({ identity }),
    signedInState,
  );
  check("events", events, ["signedOut", "signOutIncomplete"]);
  check("final state", state.status, "signedOut");
  check("error shown", state.error, undefined);
  check("returns", result, false);
}

console.log("3. Signing out when endSession throws (a bug)");
{
  const identity = createInMemoryIdentity({ user: alice });
  const broken = {
    ...identity,
    endSession: () => {
      throw new Error("a bug in endSession");
    },
  };
  const { events, state, result } = await run(
    "signOut",
    signOut({ identity: broken }),
    signedInState,
  );
  check("events", events, ["signedOut", "sessionFailed"]);
  check("final state", state.status, "failed");
  check("User shown", state.user, undefined);
  check("returns", result, false);
}

console.log("4. Every other use-case reports an err as sessionFailed");
{
  const failing = createInMemoryIdentity({
    failing: ["storedUser", "redirectToSignIn", "handleSignInCallback"],
  });
  const restored = await run(
    "restoreSession",
    restoreSession({ identity: failing }),
    initialSessionState,
  );
  check("restoreSession events", restored.events, ["sessionFailed"]);
  const signingIn = await run(
    "signIn",
    signIn({ returnTo: "/notes" }, { identity: failing }),
    initialSessionState,
  );
  check("signIn events", signingIn.events, ["signInStarted", "sessionFailed"]);
  const completing = await run(
    "completeSignIn (no callback)",
    completeSignIn({ identity: createInMemoryIdentity() }),
    initialSessionState,
  );
  check("completeSignIn events", completing.events, [
    "signInCompleting",
    "sessionFailed",
  ]);
  check("completeSignIn returns", completing.result, "/");
}

console.log(failures === 0 ? "all scenarios OK" : `${failures} check(s) FAILED`);
process.exit(failures === 0 ? 0 : 1);
