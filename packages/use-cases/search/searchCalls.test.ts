import { describe, expect, it } from "vitest";
import type { FeatureCallPart } from "../chat/conversation";
import { readSearchStart, searchStartName } from "./searchCalls";

function call(
  name: string,
  args: FeatureCallPart["args"] = {},
): FeatureCallPart {
  return { kind: "featureCall", name, args };
}

describe("readSearchStart", () => {
  it("reads the query of a search:start call", () => {
    expect(
      readSearchStart(call(searchStartName, { query: "grace" })),
    ).toStrictEqual({ query: "grace" });
  });

  it("trims the query", () => {
    expect(
      readSearchStart(call(searchStartName, { query: "  desert prayer \n" })),
    ).toStrictEqual({ query: "desert prayer" });
  });

  it.each([
    ["empty", ""],
    ["only spaces", "   "],
  ])("refuses a query that is %s", (_what, query) => {
    expect(readSearchStart(call(searchStartName, { query }))).toBeUndefined();
  });

  it("refuses a call with no query", () => {
    expect(readSearchStart(call(searchStartName))).toBeUndefined();
  });

  it("refuses a query that is not text", () => {
    expect(
      readSearchStart(call(searchStartName, { query: 7 })),
    ).toBeUndefined();
  });

  it("ignores args it does not know", () => {
    expect(
      readSearchStart(
        call(searchStartName, { query: "grace", era: "Ante-Nicene", page: 2 }),
      ),
    ).toStrictEqual({ query: "grace" });
  });

  it.each(["notes:open", "search:open", "searches:start"])(
    "refuses a call named %s",
    (name) => {
      expect(readSearchStart(call(name, { query: "grace" }))).toBeUndefined();
    },
  );
});
