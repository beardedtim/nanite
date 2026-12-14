import { describe, expect, it } from "vitest";
import { readConfig } from "../src/config";

// The variable's name, kept out of the object literals because it is not camelCase.
const assistantUrlVariable = "ASSISTANT_URL";
const sorenUrlVariable = "SOREN_URL";

describe("readConfig", () => {
  it("reaches the Assistant service where it binds in development, by default", () => {
    expect(readConfig({}).assistantUrl).toBe("http://127.0.0.1:8788");
  });

  it("reads the Assistant service's address from ASSISTANT_URL", () => {
    expect(
      readConfig({ [assistantUrlVariable]: "http://assistant.test:9000" })
        .assistantUrl,
    ).toBe("http://assistant.test:9000");
  });

  it("refuses an ASSISTANT_URL that is not a URL", () => {
    expect(() => readConfig({ [assistantUrlVariable]: "not a url" })).toThrow(
      "ASSISTANT_URL must be a URL.",
    );
  });

  it("reaches Soren where its API binds in development, by default", () => {
    expect(readConfig({}).sorenUrl).toBe("http://127.0.0.1:9900");
  });

  it("reads Soren's address from SOREN_URL, keeping its path", () => {
    expect(
      readConfig({ [sorenUrlVariable]: "https://example.org/soren" }).sorenUrl,
    ).toBe("https://example.org/soren");
  });

  it("refuses a SOREN_URL that is not a URL", () => {
    expect(() => readConfig({ [sorenUrlVariable]: "nope" })).toThrow(
      "SOREN_URL must be a URL.",
    );
  });
});
