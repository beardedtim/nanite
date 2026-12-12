import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import type { Identity } from "./ports";
import { unexpectedSessionFailure } from "./reportingSessionFailures";
import { signIn } from "./signIn";
import { fakeIdentity } from "./testPorts";

describe("signIn", () => {
  it("reports the start, then redirects with the return path", async () => {
    const { identity, redirects } = fakeIdentity();

    const { events } = await drain(
      signIn({ returnTo: "/notes?x=1" }, { identity }),
    );

    expect(events).toStrictEqual([{ type: "signInStarted" }]);
    expect(redirects).toStrictEqual(["/notes?x=1"]);
  });

  it("redirects with / when the return path leaves the app", async () => {
    const { identity, redirects } = fakeIdentity();

    await drain(signIn({ returnTo: "//evil.com" }, { identity }));

    expect(redirects).toStrictEqual(["/"]);
  });

  it("reports the start before the redirect, which may never settle", async () => {
    const redirects: string[] = [];
    const leavingPage: Identity = {
      ...fakeIdentity().identity,
      redirectToSignIn: (returnTo) => {
        redirects.push(returnTo);
        return new Promise<never>(() => {
          // The page navigates away, so this never settles.
        });
      },
    };

    const first = await signIn(
      { returnTo: "/notes" },
      { identity: leavingPage },
    ).next();

    expect(first).toStrictEqual({
      done: false,
      value: { type: "signInStarted" },
    });
    expect(redirects).toStrictEqual([]);
  });

  it("reports a failure instead of throwing when the redirect fails", async () => {
    const { identity } = fakeIdentity({ failing: ["redirectToSignIn"] });

    const { events } = await drain(
      signIn({ returnTo: "/notes" }, { identity }),
    );

    expect(events).toStrictEqual([
      { type: "signInStarted" },
      { type: "sessionFailed", message: unexpectedSessionFailure },
    ]);
  });
});
