import { ok } from "@nanite/lib";
import { describe, expect, it } from "vitest";
import { createOidcIdentity } from "./oidcIdentity";
import { alice, callbackUrl, fakeManager, oidcUser } from "./testManager";

describe("createOidcIdentity", () => {
  describe("storedUser", () => {
    it("is undefined when no User is stored", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toStrictEqual(ok(undefined));
    });

    it("reads the stored User", async () => {
      const fake = fakeManager({ stored: oidcUser() });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toStrictEqual(ok(alice));
    });

    it("counts a User whose access token has expired as none", async () => {
      const fake = fakeManager({ stored: oidcUser({ expired: true }) });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toStrictEqual(ok(undefined));
    });

    it("reads a User whose token never expires", async () => {
      const fake = fakeManager({ stored: oidcUser({ expired: undefined }) });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toStrictEqual(ok(alice));
    });
  });

  describe("signing in", () => {
    it("sends returnTo in the sign-in request's state", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager);

      await expect(
        identity.redirectToSignIn("/notes?x=1"),
      ).resolves.toStrictEqual(ok());

      expect(fake.redirectStates).toStrictEqual(["/notes?x=1"]);
    });

    it("gets returnTo back from the callback, with the User", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await identity.redirectToSignIn("/notes?x=1");

      await expect(identity.handleSignInCallback()).resolves.toStrictEqual(
        ok({ user: alice, returnTo: "/notes?x=1" }),
      );
      expect(fake.callbackUrls).toStrictEqual([callbackUrl]);
    });

    it("returns to / when the callback's User carries no state", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await expect(identity.handleSignInCallback()).resolves.toStrictEqual(
        ok({ user: alice, returnTo: "/" }),
      );
    });

    it("leaves the User stored after the callback", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await identity.handleSignInCallback();

      await expect(identity.storedUser()).resolves.toStrictEqual(ok(alice));
    });
  });

  describe("handling the same callback twice (StrictMode)", () => {
    it("asks the manager once and answers both calls alike", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await identity.redirectToSignIn("/notes");
      const [first, second] = await Promise.all([
        identity.handleSignInCallback(),
        identity.handleSignInCallback(),
      ]);

      expect(first).toStrictEqual(ok({ user: alice, returnTo: "/notes" }));
      expect(second).toStrictEqual(first);
      expect(
        fake.calls.filter((call) => call === "signinRedirectCallback"),
      ).toHaveLength(1);
    });

    it("answers a later call for the same URL from the first result", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await identity.handleSignInCallback();
      await identity.handleSignInCallback();

      expect(fake.callbackUrls).toStrictEqual([callbackUrl]);
    });

    it("handles a callback at a new URL afresh", async () => {
      const fake = fakeManager();
      const urls = [callbackUrl, `${callbackUrl}-2`];
      let current = 0;
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => urls[current] ?? callbackUrl,
      });

      await identity.handleSignInCallback();
      current = 1;
      await identity.handleSignInCallback();

      expect(fake.callbackUrls).toStrictEqual(urls);
    });
  });

  describe("endSession", () => {
    it("signs out at the provider and leaves no User stored", async () => {
      const fake = fakeManager({ stored: oidcUser() });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.endSession()).resolves.toStrictEqual(ok());

      expect(fake.calls).toContain("signoutRedirect");
      await expect(identity.storedUser()).resolves.toStrictEqual(ok(undefined));
    });
  });
});
