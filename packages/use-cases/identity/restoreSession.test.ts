import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { unexpectedSessionFailure } from "./reportingSessionFailures";
import { restoreSession } from "./restoreSession";
import { aSignedInUser, fakeIdentity } from "./testPorts";

describe("restoreSession", () => {
  it("reports and returns the User in the stored session", async () => {
    const alice = aSignedInUser();
    const { identity } = fakeIdentity({ stored: alice });

    const { events, result } = await drain(restoreSession({ identity }));

    expect(events).toStrictEqual([{ type: "sessionRestored", user: alice }]);
    expect(result).toStrictEqual(alice);
  });

  it("reports that no session was found when none is stored", async () => {
    const { identity } = fakeIdentity();

    const { events, result } = await drain(restoreSession({ identity }));

    expect(events).toStrictEqual([{ type: "noSessionFound" }]);
    expect(result).toBeUndefined();
  });

  it("reports a failure instead of throwing when the session cannot be read", async () => {
    const { identity } = fakeIdentity({
      stored: aSignedInUser(),
      failing: ["storedUser"],
    });

    const { events, result } = await drain(restoreSession({ identity }));

    expect(events).toStrictEqual([
      { type: "sessionFailed", message: unexpectedSessionFailure },
    ]);
    expect(result).toBeUndefined();
  });
});
