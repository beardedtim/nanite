import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { completeSignIn } from "./completeSignIn";
import { unexpectedSessionFailure } from "./reportingSessionFailures";
import { aSignedInUser, fakeIdentity } from "./testPorts";

describe("completeSignIn", () => {
  it("reports completing, then the signed-in User, and returns the return path", async () => {
    const alice = aSignedInUser();
    const { identity } = fakeIdentity({
      callback: { user: alice, returnTo: "/notes?x=1" },
    });

    const { events, result } = await drain(completeSignIn({ identity }));

    expect(events).toStrictEqual([
      { type: "signInCompleting" },
      { type: "signedIn", user: alice, returnTo: "/notes?x=1" },
    ]);
    expect(result).toBe("/notes?x=1");
  });

  it("goes to / when the return path leaves the app", async () => {
    const alice = aSignedInUser();
    const { identity } = fakeIdentity({
      callback: { user: alice, returnTo: "https://evil.com" },
    });

    const { events, result } = await drain(completeSignIn({ identity }));

    expect(events).toContainEqual({
      type: "signedIn",
      user: alice,
      returnTo: "/",
    });
    expect(result).toBe("/");
  });

  it("reports a failure instead of throwing, and returns /, when the callback fails", async () => {
    const { identity } = fakeIdentity();

    const { events, result } = await drain(completeSignIn({ identity }));

    expect(events).toStrictEqual([
      { type: "signInCompleting" },
      { type: "sessionFailed", message: unexpectedSessionFailure },
    ]);
    expect(result).toBe("/");
  });
});
