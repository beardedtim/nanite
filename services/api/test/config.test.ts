import { describe, expect, it } from "vitest";
import { readConfig } from "../src/config";

// The variable's name, kept out of the object literals because it is not camelCase.
const assistantUrlVariable = "ASSISTANT_URL";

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
});
