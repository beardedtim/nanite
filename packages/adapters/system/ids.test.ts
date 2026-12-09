import { describe, expect, it } from "vitest";
import { randomIds } from "./ids";

const uuidV4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

describe("randomIds", () => {
  it("gives a different UUID every time", () => {
    const ids = Array.from({ length: 100 }, () => randomIds.next());

    for (const id of ids) {
      expect(id).toMatch(uuidV4);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});
