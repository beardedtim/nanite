import { describe, expect, it } from "vitest";
import { createOidcAccessToken } from "./oidcAccessToken";
import { aliceAccessToken, fakeManager, oidcUser } from "./testManager";

describe("createOidcAccessToken", () => {
  it("resolves the stored User's access token", async () => {
    const fake = fakeManager({ stored: oidcUser() });

    await expect(createOidcAccessToken(fake.manager)()).resolves.toBe(
      aliceAccessToken,
    );
  });

  it("resolves the token of a User whose token never expires", async () => {
    const fake = fakeManager({ stored: oidcUser({ expired: undefined }) });

    await expect(createOidcAccessToken(fake.manager)()).resolves.toBe(
      aliceAccessToken,
    );
  });

  it("reads the stored User afresh each time, so a renewed token is sent", async () => {
    const fake = fakeManager();
    const accessToken = createOidcAccessToken(fake.manager);

    await expect(accessToken()).resolves.toBeUndefined();
    await fake.manager.signinRedirectCallback("http://localhost:5173/");
    await expect(accessToken()).resolves.toBe(aliceAccessToken);
    expect(fake.calls).toStrictEqual([
      "getUser",
      "signinRedirectCallback",
      "getUser",
    ]);
  });

  it("resolves undefined when no User is stored", async () => {
    const fake = fakeManager();

    await expect(
      createOidcAccessToken(fake.manager)(),
    ).resolves.toBeUndefined();
  });

  it("resolves undefined when the stored User's token has expired", async () => {
    const fake = fakeManager({ stored: oidcUser({ expired: true }) });

    await expect(
      createOidcAccessToken(fake.manager)(),
    ).resolves.toBeUndefined();
  });

  it("resolves undefined when the stored User cannot be read", async () => {
    const fake = fakeManager({
      stored: oidcUser(),
      getUserError: new DOMException("blocked", "SecurityError"),
    });

    await expect(
      createOidcAccessToken(fake.manager)(),
    ).resolves.toBeUndefined();
  });
});
