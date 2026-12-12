import { describe, expect, it } from "vitest";
import type { OidcManager, OidcUser } from "./oidcIdentity";
import { createOidcIdentity } from "./oidcIdentity";

// The OIDC claim, by name (a computed key keeps its spelling).
const username = "preferred_username";
const aliceProfile = { sub: "user-1", [username]: "alice" };
const alice = { id: "user-1", name: "alice" };
const callbackUrl = "http://localhost:5173/auth/callback?code=one&state=one";

function oidcUser(overrides: Partial<OidcUser> = {}): OidcUser {
  return { profile: aliceProfile, expired: false, ...overrides };
}

interface FakeManagerOptions {
  /** The User stored at the start. */
  readonly stored?: OidcUser;
  /** The User the callback answers; its `state` is the last redirect's. */
  readonly callbackUser?: OidcUser;
  /** The callback rejects instead. */
  readonly callbackFails?: boolean;
  /**
   * `signoutRedirect` rejects before it removes the User (as it would if it
   * failed before reaching its own removal).
   */
  readonly signoutFails?: boolean;
}

/**
 * A hand-written `OidcManager` that behaves like `UserManager` at this seam:
 * the callback stores its User and carries back the redirect's `state`, and
 * a sign-out that succeeds removes the User before it navigates. It records
 * what reached it.
 */
function fakeManager(options: FakeManagerOptions = {}) {
  let stored = options.stored ?? null;
  let lastState: string | undefined;
  const calls: string[] = [];
  const redirectStates: string[] = [];
  const callbackUrls: string[] = [];

  const manager: OidcManager = {
    getUser: () => {
      calls.push("getUser");
      return Promise.resolve(stored);
    },
    signinRedirect: ({ state }) => {
      calls.push("signinRedirect");
      redirectStates.push(state);
      lastState = state;
      return Promise.resolve();
    },
    signinRedirectCallback: (url) => {
      calls.push("signinRedirectCallback");
      callbackUrls.push(url);
      if (options.callbackFails === true) {
        return Promise.reject(new Error("No matching state found in storage"));
      }
      const user = {
        ...(options.callbackUser ?? oidcUser()),
        ...(lastState === undefined ? {} : { state: lastState }),
      };
      stored = user;
      return Promise.resolve(user);
    },
    signoutRedirect: () => {
      calls.push("signoutRedirect");
      if (options.signoutFails === true) {
        return Promise.reject(new TypeError("Failed to fetch"));
      }
      stored = null;
      return Promise.resolve();
    },
    removeUser: () => {
      calls.push("removeUser");
      stored = null;
      return Promise.resolve();
    },
  };
  return {
    manager,
    calls,
    redirectStates,
    callbackUrls,
    stored: () => stored,
  };
}

describe("createOidcIdentity", () => {
  describe("storedUser", () => {
    it("is undefined when no User is stored", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toBeUndefined();
    });

    it("reads the stored User", async () => {
      const fake = fakeManager({ stored: oidcUser() });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toStrictEqual(alice);
    });

    it("counts a User whose access token has expired as none", async () => {
      const fake = fakeManager({ stored: oidcUser({ expired: true }) });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toBeUndefined();
    });

    it("reads a User whose token never expires", async () => {
      const fake = fakeManager({ stored: oidcUser({ expired: undefined }) });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).resolves.toStrictEqual(alice);
    });

    it("rejects when the stored User has no subject", async () => {
      const fake = fakeManager({
        stored: oidcUser({ profile: { [username]: "alice" } }),
      });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.storedUser()).rejects.toThrow("no usable subject");
    });
  });

  describe("signing in", () => {
    it("sends returnTo in the sign-in request's state", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager);

      await identity.redirectToSignIn("/notes?x=1");

      expect(fake.redirectStates).toStrictEqual(["/notes?x=1"]);
    });

    it("gets returnTo back from the callback, with the User", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await identity.redirectToSignIn("/notes?x=1");

      await expect(identity.handleSignInCallback()).resolves.toStrictEqual({
        user: alice,
        returnTo: "/notes?x=1",
      });
      expect(fake.callbackUrls).toStrictEqual([callbackUrl]);
    });

    it("returns to / when the callback's User carries no state", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await expect(identity.handleSignInCallback()).resolves.toStrictEqual({
        user: alice,
        returnTo: "/",
      });
    });

    it("leaves the User stored after the callback", async () => {
      const fake = fakeManager();
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await identity.handleSignInCallback();

      await expect(identity.storedUser()).resolves.toStrictEqual(alice);
    });

    it("rejects when the callback's User has no subject", async () => {
      const fake = fakeManager({
        callbackUser: oidcUser({ profile: { sub: "" } }),
      });
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await expect(identity.handleSignInCallback()).rejects.toThrow(
        "no usable subject",
      );
    });

    it("rejects when the manager cannot finish signing in", async () => {
      const fake = fakeManager({ callbackFails: true });
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await expect(identity.handleSignInCallback()).rejects.toThrow(
        "No matching state",
      );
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

      expect(first).toStrictEqual({ user: alice, returnTo: "/notes" });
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

    it("rejects both calls, asking once, when the callback fails", async () => {
      const fake = fakeManager({ callbackFails: true });
      const identity = createOidcIdentity(fake.manager, {
        currentUrl: () => callbackUrl,
      });

      await expect(identity.handleSignInCallback()).rejects.toThrow(
        "No matching state",
      );
      await expect(identity.handleSignInCallback()).rejects.toThrow(
        "No matching state",
      );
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

      await identity.endSession();

      expect(fake.calls).toContain("signoutRedirect");
      await expect(identity.storedUser()).resolves.toBeUndefined();
    });

    it("removes the User, then rejects, when the provider sign-out fails", async () => {
      const fake = fakeManager({ stored: oidcUser(), signoutFails: true });
      const identity = createOidcIdentity(fake.manager);

      await expect(identity.endSession()).rejects.toThrow("Failed to fetch");

      expect(fake.calls).toContain("removeUser");
      expect(fake.stored()).toBeNull();
      await expect(identity.storedUser()).resolves.toBeUndefined();
    });
  });
});
