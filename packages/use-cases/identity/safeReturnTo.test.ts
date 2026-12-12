import { describe, expect, it } from "vitest";
import { safeReturnTo } from "./safeReturnTo";

describe("safeReturnTo", () => {
  it.each(["/", "/notes", "/notes?x=1", "/notes/a?x=1#top"])(
    "keeps %j",
    (path) => {
      expect(safeReturnTo(path)).toBe(path);
    },
  );

  it.each([
    ["another host", "//evil.com"],
    ["another host, by backslash", "/\\evil.com"],
    ["a full URL", "https://evil.com"],
    ["a relative path", "notes"],
    ["an empty string", ""],
    ["a newline", "/notes\nSet-Cookie: x"],
    ["a tab", "/no\ttes"],
    ["a NUL", "/notes\u0000"],
    ["a DEL", "/notes\u007F"],
    ["a C1 control", "/notes\u0085"],
  ])("sends %s to /", (_what, path) => {
    expect(safeReturnTo(path)).toBe("/");
  });
});
