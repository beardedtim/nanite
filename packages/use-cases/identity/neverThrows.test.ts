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

type Case = readonly [
  name: string,
  start: (identity: Identity) => AsyncGenerator<IdentityEvent, unknown>,
  fallback: unknown,
  lastWhenPortsFail: IdentityEvent,
];

const cases: readonly Case[] = [
  [
    "restoreSession",
    (identity: Identity) => restoreSession({ identity }),
    undefined,
    failed,
  ],
  [
    "signIn",
    (identity: Identity) => signIn({ returnTo: "/notes" }, { identity }),
    undefined,
    failed,
  ],
  [
    "completeSignIn",
    (identity: Identity) => completeSignIn({ identity }),
    "/",
    failed,
  ],
  [
    "signOut",
    (identity: Identity) => signOut({ identity }),
    false,
    // `endSession` failing is expected: the User is still signed out.
    { type: "signOutIncomplete" } satisfies IdentityEvent,
  ],
];

describe.each(cases)("%s", (_name, start, fallback, lastWhenPortsFail) => {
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

  it("ends with a failure event, not a throw, when every port rejects", async () => {
    const { identity } = fakeIdentity({ failing: everyMethod });

    const { events, result } = await drain(start(identity));

    expect(events.at(-1)).toStrictEqual(lastWhenPortsFail);
    expect(result).toStrictEqual(fallback);
  });

  it("ends with a failure event, not a throw, when every port throws", async () => {
    const { events, result } = await drain(start(throwingIdentity));

    expect(events.at(-1)).toStrictEqual(lastWhenPortsFail);
    expect(result).toStrictEqual(fallback);
  });
});
