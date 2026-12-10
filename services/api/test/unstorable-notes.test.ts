import { describe, expect, it } from "vitest";
import { groceries, listed, noteId, put, runningApi } from "./notes";

const badRequest = 400;

function escapeRegExp(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

// Text Postgres would refuse, or give back changed, is the client's mistake:
// a 400, not a 500.
describe("the notes API, given what Postgres cannot store", () => {
  it.each([
    ["a NUL in the title", { title: "Milk\u0000" }, "NUL character", "title"],
    ["a NUL in the body", { body: "\u0000" }, "NUL character", "body"],
    [
      "a NUL deep in an unknown field",
      { extra: { tags: ["a\u0000b"] } },
      "NUL character",
      "extra.tags[0]",
    ],
    [
      "a NUL in a field name",
      { "colour\u0000": "green" },
      "NUL character (U+0000) (in a field name)",
      '["colour',
    ],
    [
      "a lone surrogate in the title",
      { title: "\ud800" },
      "lone surrogate",
      "title",
    ],
    [
      "a lone surrogate in an unknown field",
      { extra: { note: "\udfff!" } },
      "lone surrogate",
      "extra.note",
    ],
    [
      "year 0000",
      { createdAt: "0000-01-01T00:00:00.000Z" },
      "year 0000",
      "createdAt",
    ],
  ])(
    "refuses a note Postgres cannot store: %s",
    async (_case, change, problem, at) => {
      const { api, logged } = await runningApi();

      const response = await put(api, `/notes/${noteId}`, {
        ...groceries,
        ...change,
      });

      expect(response.status).toBe(badRequest);
      expect(await response.json()).toStrictEqual({
        error: expect.stringMatching(
          new RegExp(
            `${escapeRegExp(problem)}[^\\n]*\\n {2}→ at ${escapeRegExp(at)}`,
            "u",
          ),
        ),
      });
      expect(await listed(api)).toStrictEqual([]);
      expect(logged).toStrictEqual([]);
    },
  );

  it("refuses an unknown field named __proto__", async () => {
    const { api } = await runningApi();

    const response = await api.request(`/notes/${noteId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(groceries).replace(
        "{",
        '{"__proto__":{"pinned":true},',
      ),
    });

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual({
      error: expect.stringContaining("A field cannot be named __proto__"),
    });
    expect(await listed(api)).toStrictEqual([]);
  });
});
