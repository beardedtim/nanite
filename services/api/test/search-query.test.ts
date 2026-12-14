import { describe, expect, it } from "vitest";
import {
  apiOnSoren,
  fakeSoren,
  postSearch,
  type SorenCall,
  searchBody,
  searchCalls,
} from "./soren";
import { json, sorenCursor, sorenSources } from "./sorenAnswers";

const ok = 200;

// Soren's field name that is not camelCase, kept out of the object literals.
const nextCursor = "next_cursor";

/** What Soren was asked to search for `body`, and the status the API answered. */
async function sorenAskedFor(
  body: unknown,
  answers: Parameters<typeof fakeSoren>[0] = {},
): Promise<{ status: number; asked: SorenCall[] }> {
  const { soren, calls } = fakeSoren(answers);
  const response = await postSearch(apiOnSoren(soren), body);
  return { status: response.status, asked: searchCalls(calls) };
}

/** A Soren whose CCEL also declares a range and a text Filter, as Soren's F will. */
const withRangeAndText = {
  sources: () => {
    const { sources } = sorenSources();
    return json({
      sources: sources.map((source) =>
        source.key === "ccel"
          ? {
              ...source,
              filters: [
                ...source.filters,
                { key: "year", name: "Year", kind: "range" },
                { key: "work", name: "Work", kind: "text" },
              ],
            }
          : source,
      ),
    });
  },
  // Soren checks no range or text value yet, so these skip its checks.
  searchUnchecked: () =>
    json({ total: 0, [nextCursor]: null, hits: [], facets: {} }),
};

describe("POST /v0/search: what Soren is asked", () => {
  it("asks for the first page of 10 of the chosen Collection, with the words trimmed", async () => {
    expect(
      await sorenAskedFor(searchBody({ query: "  free grace " })),
    ).toStrictEqual({
      status: ok,
      asked: [
        {
          method: "POST",
          path: "/api/search",
          body: {
            q: "free grace",
            sources: [{ source: "ccel", filters: {} }],
            limit: 10,
          },
        },
      ],
    });
  });

  it("asks for every chosen Collection, in order, each with its own Filters, without their kinds", async () => {
    const body = searchBody({
      collections: [
        {
          collectionId: "ccel",
          filters: {
            author: { kind: "choice", value: "augustine" },
            tradition: { kind: "choice", value: "anglican" },
          },
        },
        {
          collectionId: "bible",
          filters: { translation: { kind: "choice", value: "NIV" } },
        },
        { collectionId: "sefaria", filters: {} },
      ],
    });

    expect(await sorenAskedFor(body)).toMatchObject({
      status: ok,
      asked: [
        {
          body: {
            sources: [
              {
                source: "ccel",
                filters: { author: "augustine", tradition: "anglican" },
              },
              { source: "bible", filters: { translation: "NIV" } },
              { source: "sefaria", filters: {} },
            ],
          },
        },
      ],
    });
  });

  it("passes the cursor on as it came", async () => {
    const cursor = sorenCursor(10);

    expect(await sorenAskedFor(searchBody({ cursor }))).toMatchObject({
      status: ok,
      asked: [{ body: { cursor } }],
    });
  });

  it("sends a range as its ends, leaving out the one not set, and a text as its value", async () => {
    const body = searchBody({
      collections: [
        {
          collectionId: "ccel",
          filters: {
            year: { kind: "range", from: 354, to: null },
            work: { kind: "text", value: " Confessions " },
          },
        },
      ],
    });

    expect(await sorenAskedFor(body, withRangeAndText)).toMatchObject({
      status: ok,
      asked: [
        {
          body: {
            sources: [
              {
                source: "ccel",
                filters: { year: { from: 354 }, work: "Confessions" },
              },
            ],
          },
        },
      ],
    });
  });
});
