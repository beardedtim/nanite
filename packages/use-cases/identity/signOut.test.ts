import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { signOut } from "./signOut";
import type { Identity } from "./ports";
import { aSignedInUser, fakeIdentity } from "./testPorts";

describe("signOut", () => {
  it("ends the session and reports the User signed out", async () => {
    const fake = fakeIdentity({ stored: aSignedInUser() });

    const { events, result } = await drain(
      signOut({ identity: fake.identity }),
    );

    expect(events).toStrictEqual([{ type: "signedOut" }]);
    expect(result).toBe(true);
    expect(fake.endSessionCalls()).toBe(1);
    expect(fake.storedUser()).toBeUndefined();
  });

  it("reports signed out, then incomplete, when the provider cannot end its session", async () => {
    const fake = fakeIdentity({
      stored: aSignedInUser(),
      failing: ["endSession"],
    });

    const { events, result } = await drain(
      signOut({ identity: fake.identity }),
    );

    expect(events).toStrictEqual([
      { type: "signedOut" },
      { type: "signOutIncomplete" },
    ]);
    expect(result).toBe(false);
    expect(fake.storedUser()).toBeUndefined();
  });

  it("reports signed out before the provider answers, which may never happen", async () => {
    // The provider's sign-out page replaces the app, so `endSession` may never settle.
    const fake = fakeIdentity({ stored: aSignedInUser() });
    let endSessionCalls = 0;
    const leavingPage: Identity = {
      ...fake.identity,
      endSession: () => {
        endSessionCalls += 1;
        return new Promise<never>(() => {
          // The page navigates away, so this never settles.
        });
      },
    };

    const first = await signOut({ identity: leavingPage }).next();

    expect(first).toStrictEqual({ done: false, value: { type: "signedOut" } });
    expect(endSessionCalls).toBe(0);
  });
});
