import { ok } from "@nanite/lib";
import type { SignedInUser } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createInMemoryIdentity } from "./inMemoryIdentity";

const alice: SignedInUser = { id: "user-1", name: "alice" };

/** Lets every pending promise callback and timer run. */
function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/** Whether `promise` has settled, without waiting for it. */
function tracked(promise: Promise<unknown>): { settled: () => boolean } {
  let settled = false;
  promise.then(
    () => {
      settled = true;
    },
    () => {
      settled = true;
    },
  );
  return { settled: () => settled };
}

describe("createInMemoryIdentity", () => {
  it("has no stored User when it starts without one", async () => {
    const identity = createInMemoryIdentity();

    await expect(identity.storedUser()).resolves.toStrictEqual(ok(undefined));
  });

  it("starts with the User it is given", async () => {
    const identity = createInMemoryIdentity({ user: alice });

    await expect(identity.storedUser()).resolves.toStrictEqual(ok(alice));
  });

  it("records each redirect's return path as soon as it is called", () => {
    const identity = createInMemoryIdentity();

    void identity.redirectToSignIn("/notes?x=1");

    expect(identity.redirects).toStrictEqual(["/notes?x=1"]);
    expect(identity.calls).toStrictEqual(["redirectToSignIn"]);
  });

  it("leaves the page on a redirect, settling only when the page comes back", async () => {
    const identity = createInMemoryIdentity();

    const redirect = identity.redirectToSignIn("/notes");
    const progress = tracked(redirect);
    await settle();

    expect(progress.settled()).toBe(false);

    identity.comeBack();

    await expect(redirect).resolves.toStrictEqual(ok());
  });

  it("leaves the page again on a redirect after the page came back", async () => {
    const identity = createInMemoryIdentity();
    const first = identity.redirectToSignIn("/");
    await settle();
    identity.comeBack();
    await first;

    const second = identity.redirectToSignIn("/notes");
    const progress = tracked(second);
    await settle();

    expect(progress.settled()).toBe(false);

    identity.comeBack();

    await expect(second).resolves.toStrictEqual(ok());
  });

  it("does not bring back a held redirect, which has not left the page yet", async () => {
    const identity = createInMemoryIdentity({ holding: ["redirectToSignIn"] });

    const redirect = identity.redirectToSignIn("/notes");
    const progress = tracked(redirect);
    await settle();
    identity.comeBack();
    identity.release("redirectToSignIn");
    await settle();

    expect(progress.settled()).toBe(false);
    expect(identity.redirects).toStrictEqual(["/notes"]);

    identity.comeBack();

    await expect(redirect).resolves.toStrictEqual(ok());
  });

  it("answers the queued callback and stores its User", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/notes" },
    });

    await expect(identity.handleSignInCallback()).resolves.toStrictEqual(
      ok({ user: alice, returnTo: "/notes" }),
    );
    await expect(identity.storedUser()).resolves.toStrictEqual(ok(alice));
  });

  it("answers the same callback when it is handled twice", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/notes" },
    });

    await identity.handleSignInCallback();

    await expect(identity.handleSignInCallback()).resolves.toStrictEqual(
      ok({ user: alice, returnTo: "/notes" }),
    );
  });

  it("answers rejected for the callback when none is queued, storing nothing", async () => {
    const identity = createInMemoryIdentity();

    await expect(identity.handleSignInCallback()).resolves.toStrictEqual({
      ok: false,
      error: { kind: "rejected", detail: "No sign-in callback in this URL." },
    });
    await expect(identity.storedUser()).resolves.toStrictEqual(ok(undefined));
  });

  it("clears the stored session when the session ends", async () => {
    const identity = createInMemoryIdentity({ user: alice });

    await expect(identity.endSession()).resolves.toStrictEqual(ok());

    await expect(identity.storedUser()).resolves.toStrictEqual(ok(undefined));
  });

  it("clears the stored session, then answers unavailable, when ending it fails", async () => {
    const identity = createInMemoryIdentity({
      user: alice,
      failing: ["endSession"],
    });

    await expect(identity.endSession()).resolves.toStrictEqual({
      ok: false,
      error: {
        kind: "unavailable",
        detail: "endSession failed (in-memory identity told to fail)",
      },
    });
    await expect(identity.storedUser()).resolves.toStrictEqual(ok(undefined));
  });

  it.each([
    [
      "storedUser",
      (i: ReturnType<typeof createInMemoryIdentity>) => i.storedUser(),
    ],
    [
      "redirectToSignIn",
      (i: ReturnType<typeof createInMemoryIdentity>) => i.redirectToSignIn("/"),
    ],
    [
      "handleSignInCallback",
      (i: ReturnType<typeof createInMemoryIdentity>) =>
        i.handleSignInCallback(),
    ],
  ] as const)(
    "answers unavailable for %s when told to fail",
    async (method, call) => {
      const identity = createInMemoryIdentity({
        user: alice,
        callback: { user: alice, returnTo: "/" },
        failing: [method],
      });

      await expect(call(identity)).resolves.toStrictEqual({
        ok: false,
        error: {
          kind: "unavailable",
          detail: `${method} failed (in-memory identity told to fail)`,
        },
      });
    },
  );

  it("records every call in order", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/" },
    });

    await identity.handleSignInCallback();
    await identity.storedUser();
    // The redirect leaves the page, so it is not awaited.
    void identity.redirectToSignIn("/");
    await identity.endSession();

    expect(identity.calls).toStrictEqual([
      "handleSignInCallback",
      "storedUser",
      "redirectToSignIn",
      "endSession",
    ]);
  });

  it("holds a call until it is released, recording it on arrival", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/notes" },
      holding: ["handleSignInCallback"],
    });

    const callback = identity.handleSignInCallback();
    const progress = tracked(callback);
    await settle();

    expect(progress.settled()).toBe(false);
    expect(identity.calls).toStrictEqual(["handleSignInCallback"]);
    await expect(identity.storedUser()).resolves.toStrictEqual(ok(undefined));

    identity.release("handleSignInCallback");

    await expect(callback).resolves.toStrictEqual(
      ok({ user: alice, returnTo: "/notes" }),
    );
    await expect(identity.storedUser()).resolves.toStrictEqual(ok(alice));
  });

  it("lets later calls through once a method is released", async () => {
    const identity = createInMemoryIdentity({
      user: alice,
      holding: ["storedUser"],
    });

    identity.release("storedUser");

    await expect(identity.storedUser()).resolves.toStrictEqual(ok(alice));
  });

  it("lets a held call settle after one that started later", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/notes" },
      holding: ["handleSignInCallback"],
    });
    const settledOrder: string[] = [];

    const callback = identity.handleSignInCallback().then(() => {
      settledOrder.push("callback");
    });
    await identity.storedUser().then(() => {
      settledOrder.push("restore");
    });
    identity.release("handleSignInCallback");
    await callback;

    expect(settledOrder).toStrictEqual(["restore", "callback"]);
  });

  it("never shares a User with its caller", async () => {
    const seed = { id: "user-1", name: "alice" };
    const identity = createInMemoryIdentity({ user: seed });

    seed.name = "mallory";
    const first = await identity.storedUser();
    if (first.ok && first.value !== undefined) {
      (first.value as { name: string }).name = "eve";
    }

    await expect(identity.storedUser()).resolves.toStrictEqual(ok(alice));
  });
});
