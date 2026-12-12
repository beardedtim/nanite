import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { signOut } from "./signOut";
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
});
