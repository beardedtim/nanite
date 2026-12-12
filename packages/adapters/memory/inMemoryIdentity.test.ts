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

    await expect(identity.storedUser()).resolves.toBeUndefined();
  });

  it("starts with the User it is given", async () => {
    const identity = createInMemoryIdentity({ user: alice });

    await expect(identity.storedUser()).resolves.toStrictEqual(alice);
  });

  it("records each redirect's return path", async () => {
    const identity = createInMemoryIdentity();

    await identity.redirectToSignIn("/notes?x=1");

    expect(identity.redirects).toStrictEqual(["/notes?x=1"]);
  });

  it("answers the queued callback and stores its User", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/notes" },
    });

    await expect(identity.handleSignInCallback()).resolves.toStrictEqual({
      user: alice,
      returnTo: "/notes",
    });
    await expect(identity.storedUser()).resolves.toStrictEqual(alice);
  });

  it("answers the same callback when it is handled twice", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/notes" },
    });

    await identity.handleSignInCallback();

    await expect(identity.handleSignInCallback()).resolves.toStrictEqual({
      user: alice,
      returnTo: "/notes",
    });
  });

  it("rejects the callback when none is queued, storing nothing", async () => {
    const identity = createInMemoryIdentity();

    await expect(identity.handleSignInCallback()).rejects.toThrow(
      "No sign-in callback",
    );
    await expect(identity.storedUser()).resolves.toBeUndefined();
  });

  it("clears the stored session when the session ends", async () => {
    const identity = createInMemoryIdentity({ user: alice });

    await identity.endSession();

    await expect(identity.storedUser()).resolves.toBeUndefined();
  });

  it("clears the stored session, then rejects, when ending it fails", async () => {
    const identity = createInMemoryIdentity({
      user: alice,
      failing: ["endSession"],
    });

    await expect(identity.endSession()).rejects.toThrow("endSession failed");
    await expect(identity.storedUser()).resolves.toBeUndefined();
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
  ] as const)("rejects %s when told to fail", async (method, call) => {
    const identity = createInMemoryIdentity({
      user: alice,
      callback: { user: alice, returnTo: "/" },
      failing: [method],
    });

    await expect(call(identity)).rejects.toThrow(`${method} failed`);
  });

  it("records every call in order", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/" },
    });

    await identity.handleSignInCallback();
    await identity.storedUser();
    await identity.redirectToSignIn("/");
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
    await expect(identity.storedUser()).resolves.toBeUndefined();

    identity.release("handleSignInCallback");

    await expect(callback).resolves.toStrictEqual({
      user: alice,
      returnTo: "/notes",
    });
    await expect(identity.storedUser()).resolves.toStrictEqual(alice);
  });

  it("lets later calls through once a method is released", async () => {
    const identity = createInMemoryIdentity({
      user: alice,
      holding: ["storedUser"],
    });

    identity.release("storedUser");

    await expect(identity.storedUser()).resolves.toStrictEqual(alice);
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
    if (first !== undefined) {
      (first as { name: string }).name = "eve";
    }

    await expect(identity.storedUser()).resolves.toStrictEqual(alice);
  });
});
