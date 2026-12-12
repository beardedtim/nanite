import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { completeSignIn } from "./completeSignIn";
import type { IdentityEvent } from "./events";
import type { Identity } from "./ports";
import { unexpectedSessionFailure } from "./reportingSessionFailures";
import { restoreSession } from "./restoreSession";
import { signIn } from "./signIn";
import { signOut } from "./signOut";
import { aSignedInUser, fakeIdentity, throwingIdentity } from "./testPorts";

const failed: IdentityEvent = {
  type: "sessionFailed",
  message: unexpectedSessionFailure,
};

function workingIdentity(): Identity {
  const alice = aSignedInUser();
  return fakeIdentity({
    stored: alice,
    callback: { user: alice, returnTo: "/notes" },
  }).identity;
}

const everyMethod = [
  "storedUser",
  "redirectToSignIn",
  "handleSignInCallback",
  "endSession",
] as const;

interface Case {
  readonly name: string;
  readonly start: (
    identity: Identity,
  ) => AsyncGenerator<IdentityEvent, unknown>;
  readonly fallback: unknown;
  readonly whenFail: readonly IdentityEvent[];
  readonly whenThrow: readonly IdentityEvent[];
}

const signedOut: IdentityEvent = { type: "signedOut" };

const cases: readonly Case[] = [
  {
    name: "restoreSession",
    start: (identity) => restoreSession({ identity }),
    fallback: undefined,
    whenFail: [failed],
    whenThrow: [failed],
  },
  {
    name: "signIn",
    start: (identity) => signIn({ returnTo: "/notes" }, { identity }),
    fallback: undefined,
    whenFail: [{ type: "signInStarted" }, failed],
    whenThrow: [{ type: "signInStarted" }, failed],
  },
  {
    name: "completeSignIn",
    start: (identity) => completeSignIn({ identity }),
    fallback: "/",
    whenFail: [{ type: "signInCompleting" }, failed],
    whenThrow: [{ type: "signInCompleting" }, failed],
  },
  {
    name: "signOut",
    start: (identity) => signOut({ identity }),
    fallback: false,
    // `endSession` failing is expected: the User is still signed out.
    whenFail: [signedOut, { type: "signOutIncomplete" }],
    // A bug in `endSession` still leaves the User signed out in the app.
    whenThrow: [signedOut, failed],
  },
];

describe.each(cases)("$name", ({ start, fallback, whenFail, whenThrow }) => {
  it("reports a failure instead of throwing when the caller throws after its first event", async () => {
    const generator = start(workingIdentity());
    await generator.next();

    const thrown = await generator.throw(new Error("boom"));

    expect(thrown).toStrictEqual({ done: false, value: failed });
    expect(await generator.next()).toStrictEqual({
      done: true,
      value: fallback,
    });
  });

  it("keeps its fallback when the caller throws again after the failure", async () => {
    const generator = start(workingIdentity());
    await generator.next();
    await generator.throw(new Error("boom"));

    expect(await generator.throw(new Error("again"))).toStrictEqual({
      done: true,
      value: fallback,
    });
  });

  // Under D4 an `err` and a throw end in the same events, so this cannot tell
  // a use-case that handles the `err` from one that throws on it.
  it("ends with its failure events when every port returns an error", async () => {
    const { identity } = fakeIdentity({ failing: everyMethod });

    const { events, result } = await drain(start(identity));

    expect(events).toStrictEqual(whenFail);
    expect(result).toStrictEqual(fallback);
  });

  it("ends with a failure event, not a throw, when every port throws", async () => {
    const { events, result } = await drain(start(throwingIdentity));

    expect(events).toStrictEqual(whenThrow);
    expect(result).toStrictEqual(fallback);
  });
});
