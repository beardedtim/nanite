import { ok } from "@nanite/lib";
import { ErrorResponse } from "oidc-client-ts";
import { describe, expect, it } from "vitest";
import { createOidcIdentity } from "./oidcIdentity";
import { callbackUrl, fakeManager, oidcUser, username } from "./testManager";

/** An `err` of `kind`, whatever its detail. */
function failed(kind: string) {
  return { ok: false, error: { kind, detail: expect.any(String) } };
}

// Every failure of the OIDC client comes back as an `err`, never a rejection.
describe("createOidcIdentity's errors", () => {
  describe("storedUser", () => {
    it("answers unreadable when the stored User has no subject", async () => {
      const fake = fakeManager({
        stored: oidcUser({ profile: { [username]: "alice" } }),
      });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toStrictEqual(
        failed("unreadable"),
      );
    });

    it("answers unavailable when the stored session can't be read", async () => {
      const fake = fakeManager({
        getUserError: new DOMException("blocked", "SecurityError"),
      });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toStrictEqual(
        failed("unavailable"),
      );
    });
  });

  describe("signing in", () => {
    it("answers unavailable when the redirect can't start", async () => {
      const fake = fakeManager({
        signinError: new TypeError("Failed to fetch"),
      });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.redirectToSignIn("/notes")).resolves.toStrictEqual(
        failed("unavailable"),
      );
    });

    it("answers unreadable when the callback's User has no subject", async () => {
      const fake = fakeManager({
        callbackUser: oidcUser({ profile: { sub: "" } }),
      });
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await expect(identity.handleSignInCallback()).resolves.toStrictEqual(
        failed("unreadable"),
      );
    });

    it.each([
      [
        "the provider refused the code",
        new ErrorResponse({ error: "invalid_grant" }),
      ],
      ["the URL holds no callback", new Error("No state in response")],
      [
        "no sign-in started here",
        new Error("No matching state found in storage"),
      ],
      ["the state does not match", new Error("State does not match")],
      ["the callback has no code", new Error("Expected code in response")],
    ])("answers rejected when %s", async (_, error) => {
      const fake = fakeManager({ callbackError: error });
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await expect(identity.handleSignInCallback()).resolves.toStrictEqual(
        failed("rejected"),
      );
    });

    it("answers unavailable when the provider can't be reached", async () => {
      const fake = fakeManager({
        callbackError: new TypeError("Failed to fetch"),
      });
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await expect(identity.handleSignInCallback()).resolves.toStrictEqual(
        failed("unavailable"),
      );
    });

    it("fails both calls alike, asking once, when the callback fails", async () => {
      const fake = fakeManager({
        callbackError: new Error("No matching state found in storage"),
      });
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await expect(identity.handleSignInCallback()).resolves.toStrictEqual(
        failed("rejected"),
      );
      await expect(identity.handleSignInCallback()).resolves.toStrictEqual(
        failed("rejected"),
      );
      expect(fake.callbackUrls).toStrictEqual([callbackUrl]);
    });
  });

  describe("endSession", () => {
    it("removes the User, then answers unavailable, when the provider sign-out fails", async () => {
      const fake = fakeManager({ stored: oidcUser(), signoutFails: true });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.endSession()).resolves.toStrictEqual(
        failed("unavailable"),
      );

      expect(fake.calls).toContain("removeUser");
      expect(fake.stored()).toBeNull();
      await expect(identity.storedUser()).resolves.toStrictEqual(ok(undefined));
    });

    it("removes the User even when the sign-out throws before it starts", async () => {
      const fake = fakeManager({ stored: oidcUser() });
      const identity = createOidcIdentity({
        ...fake.manager,
        signoutRedirect: () => {
          throw new Error("broken before the promise");
        },
      });

      await expect(identity.endSession()).resolves.toStrictEqual(
        failed("unavailable"),
      );

      expect(fake.stored()).toBeNull();
    });

    it("answers unavailable when the User can't be removed", async () => {
      const fake = fakeManager({
        stored: oidcUser(),
        signoutFails: true,
        removeUserFails: true,
      });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.endSession()).resolves.toStrictEqual(
        failed("unavailable"),
      );
    });

    it("answers the removal's failure when both the sign-out and the removal fail", async () => {
      const fake = fakeManager({
        stored: oidcUser(),
        signoutFails: true,
        removeUserFails: true,
      });
      const identity = createOidcIdentity(fake.manager);

      // The session is still stored, so that is what the error must say.
      await expect(identity.endSession()).resolves.toStrictEqual({
        ok: false,
        error: { kind: "unavailable", detail: "SecurityError: blocked" },
      });
    });
  });
});
