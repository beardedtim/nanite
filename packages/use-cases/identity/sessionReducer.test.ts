import { describe, expect, it } from "vitest";
import type { IdentityEvent } from "./events";
import {
  initialSessionState,
  type SessionState,
  sessionReducer,
} from "./sessionReducer";
import { aSignedInUser } from "./testPorts";

const alice = aSignedInUser();

const signedOut: SessionState = {
  status: "signedOut",
  user: undefined,
  error: undefined,
};
const signedInAsAlice: SessionState = {
  status: "signedIn",
  user: alice,
  error: undefined,
};
const failed: SessionState = {
  status: "failed",
  user: undefined,
  error: "Signing in didn't work. Try again.",
};
const completing: SessionState = {
  status: "completing",
  user: undefined,
  error: undefined,
};

function reduce(events: readonly IdentityEvent[]): SessionState {
  return events.reduce(sessionReducer, initialSessionState);
}

describe("sessionReducer", () => {
  it("starts checking, with no User and no error", () => {
    expect(initialSessionState).toStrictEqual({
      status: "checking",
      user: undefined,
      error: undefined,
    });
  });

  it("is signed in as the restored User", () => {
    expect(
      sessionReducer(initialSessionState, {
        type: "sessionRestored",
        user: alice,
      }),
    ).toStrictEqual(signedInAsAlice);
  });

  it("is signed out when no session is found", () => {
    expect(
      sessionReducer(initialSessionState, { type: "noSessionFound" }),
    ).toStrictEqual(signedOut);
  });

  it.each([
    ["completing a sign-in", completing],
    ["failed", failed],
    [
      "redirecting",
      { status: "redirecting", user: undefined, error: undefined },
    ],
    ["signed in", signedInAsAlice],
  ] as const)("ignores a missing session once %s", (_what, state) => {
    expect(sessionReducer(state, { type: "noSessionFound" })).toBe(state);
  });

  it("ignores a missing session while completing a sign-in", () => {
    expect(
      sessionReducer(completing, { type: "noSessionFound" }),
    ).toStrictEqual(completing);
  });

  it("is redirecting once sign-in starts, clearing any error", () => {
    expect(sessionReducer(failed, { type: "signInStarted" })).toStrictEqual({
      status: "redirecting",
      user: undefined,
      error: undefined,
    });
  });

  it("is signed out when the page comes back before signing in", () => {
    expect(
      reduce([
        { type: "noSessionFound" },
        { type: "signInStarted" },
        { type: "signInAbandoned" },
      ]),
    ).toStrictEqual(signedOut);
  });

  it.each([
    ["checking", initialSessionState],
    ["signed out", signedOut],
    ["completing a sign-in", completing],
    ["signed in", signedInAsAlice],
    ["failed", failed],
  ] as const)("ignores an abandoned sign-in while %s", (_what, state) => {
    expect(sessionReducer(state, { type: "signInAbandoned" })).toBe(state);
  });

  it("is completing while the callback is read, clearing any error", () => {
    expect(sessionReducer(failed, { type: "signInCompleting" })).toStrictEqual(
      completing,
    );
  });

  it("is signed in as the User from the callback", () => {
    expect(
      sessionReducer(completing, {
        type: "signedIn",
        user: alice,
        returnTo: "/notes",
      }),
    ).toStrictEqual(signedInAsAlice);
  });

  it("is signed out after signing out", () => {
    expect(
      sessionReducer(signedInAsAlice, { type: "signedOut" }),
    ).toStrictEqual(signedOut);
  });

  it("stays signed out, with no error, when the provider's session may live on", () => {
    expect(
      sessionReducer(signedOut, { type: "signOutIncomplete" }),
    ).toStrictEqual(signedOut);
  });

  it("drops the User and shows the message when something fails", () => {
    expect(
      sessionReducer(signedInAsAlice, {
        type: "sessionFailed",
        message: "Signing in didn't work. Try again.",
      }),
    ).toStrictEqual(failed);
  });

  it("ends signed in when the callback is handled before the restore", () => {
    expect(
      reduce([
        { type: "signInCompleting" },
        { type: "signedIn", user: alice, returnTo: "/notes" },
        { type: "sessionRestored", user: alice },
      ]),
    ).toStrictEqual(signedInAsAlice);
  });

  it("ends signed in when the restore finds nothing before the callback", () => {
    expect(
      reduce([
        { type: "noSessionFound" },
        { type: "signInCompleting" },
        { type: "signedIn", user: alice, returnTo: "/notes" },
      ]),
    ).toStrictEqual(signedInAsAlice);
  });

  it("ends signed in when the restore settles during the callback", () => {
    expect(
      reduce([
        { type: "signInCompleting" },
        { type: "noSessionFound" },
        { type: "signedIn", user: alice, returnTo: "/notes" },
      ]),
    ).toStrictEqual(signedInAsAlice);
  });

  it("keeps a failed callback's error when the restore after it finds nothing", () => {
    expect(
      reduce([
        { type: "signInCompleting" },
        {
          type: "sessionFailed",
          message: "Signing in didn't work. Try again.",
        },
        { type: "noSessionFound" },
      ]),
    ).toStrictEqual(failed);
  });

  it("ends signed out after a sign-out the provider could not finish", () => {
    expect(
      reduce([
        { type: "sessionRestored", user: alice },
        { type: "signedOut" },
        { type: "signOutIncomplete" },
      ]),
    ).toStrictEqual(signedOut);
  });

  it("leaves state alone for an event it does not know", () => {
    const unknown = { type: "sessionExpired" } as unknown as IdentityEvent;

    expect(sessionReducer(signedInAsAlice, unknown)).toBe(signedInAsAlice);
  });
});
