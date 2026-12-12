import { ok } from "@nanite/lib";
import { describe, expect, it } from "vitest";
import { toSignedInUser } from "./toSignedInUser";

// The OIDC claim, by name (a computed key keeps its spelling).
const username = "preferred_username";

describe("reading the signed-in User from a profile", () => {
  it("reads the ID from sub and the name from preferred_username", () => {
    expect(
      toSignedInUser({ sub: "user-1", [username]: "alice" }),
    ).toStrictEqual(ok({ id: "user-1", name: "alice" }));
  });

  it("keeps only the ID and name, whatever else the profile holds", () => {
    expect(
      toSignedInUser({
        sub: "user-1",
        [username]: "alice",
        email: "alice@example.com",
        iss: "http://localhost:8180/realms/nanite",
      }),
    ).toStrictEqual(ok({ id: "user-1", name: "alice" }));
  });

  it.each([
    ["missing", { sub: "user-1" }],
    ["empty", { sub: "user-1", [username]: "" }],
    ["not a string", { sub: "user-1", [username]: 42 }],
  ])("falls back to sub for the name when the username is %s", (_, profile) => {
    expect(toSignedInUser(profile)).toStrictEqual(
      ok({ id: "user-1", name: "user-1" }),
    );
  });

  it.each([
    ["missing", { [username]: "alice" }],
    ["empty", { sub: "", [username]: "alice" }],
    ["not a string", { sub: 1, [username]: "alice" }],
  ])("answers unreadable for a profile whose sub is %s", (_, profile) => {
    expect(toSignedInUser(profile)).toStrictEqual({
      ok: false,
      error: {
        kind: "unreadable",
        detail: expect.stringContaining("no usable subject"),
      },
    });
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["a string", "user-1"],
  ])("answers unreadable for a profile that is %s", (_, profile) => {
    expect(toSignedInUser(profile)).toStrictEqual({
      ok: false,
      error: {
        kind: "unreadable",
        detail: expect.stringContaining("no usable subject"),
      },
    });
  });
});
