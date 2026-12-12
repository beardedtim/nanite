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

  it("reports a failure, and returns /, when the URL holds no callback", async () => {
    // `fakeIdentity` with no callback answers `rejected`.
    const { identity } = fakeIdentity();

    const { events, result } = await drain(completeSignIn({ identity }));

    expect(events).toStrictEqual([
      { type: "signInCompleting" },
      { type: "sessionFailed", message: unexpectedSessionFailure },
    ]);
    expect(result).toBe("/");
  });

  it("reports a failure, and returns /, when the provider can't be reached", async () => {
    const { identity } = fakeIdentity({
      callback: { user: aSignedInUser(), returnTo: "/notes" },
      failing: ["handleSignInCallback"],
    });

    const { events, result } = await drain(completeSignIn({ identity }));

    expect(events).toStrictEqual([
      { type: "signInCompleting" },
      { type: "sessionFailed", message: unexpectedSessionFailure },
    ]);
    expect(result).toBe("/");
  });
});
