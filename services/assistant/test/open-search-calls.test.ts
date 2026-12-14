// An `open_search` call naming Collections and Filters: checked against the
// Collections the API sent, it becomes a `search:start` Feature Call in the
// web app's shape, or is refused with what was wrong and what is allowed.
import { describe, expect, it } from "vitest";
import { featureCalls, openSearchWith } from "./openSearch";
import { stored } from "./support";

const searchOpened = "Search is open for the User with that query.";

describe("an open_search call naming Collections and Filters", () => {
  it("gives a search:start whose collections are in the web app's CollectionSearch shape, each Filter value with its kind", async () => {
    const { pool, request, chunks, inputs } = await openSearchWith({
      query: " grace ",
      collections: [
        {
          collection: "writings",
          filters: {
            author: "augustine",
            era: "nicene",
            year: { from: 350, to: 430 },
            work: " Confessions ",
          },
        },
        { collection: "bible", filters: { translation: "niv" } },
      ],
    });
    const args = {
      query: "grace",
      collections: [
        {
          collectionId: "writings",
          filters: {
            author: { kind: "choice", value: "augustine" },
            era: { kind: "choice", value: "nicene" },
            year: { kind: "range", from: 350, to: 430 },
            work: { kind: "text", value: "Confessions" },
          },
        },
        {
          collectionId: "bible",
          filters: { translation: { kind: "choice", value: "niv" } },
        },
      ],
    };

    expect(featureCalls(chunks)).toStrictEqual([
      { type: "featureCall", name: "search:start", args },
    ]);
    expect(inputs[1]?.messages.at(-1)).toMatchObject({
      role: "tool",
      text: searchOpened,
    });
    expect((await stored(pool, request.conversationId))[1]).toMatchObject({
      parts: [
        { kind: "featureCall", name: "search:start", args },
        { kind: "text", text: "Done." },
      ],
      outcome: { state: "finished" },
    });
  });

  it("reads a range with one end as the other end null, and a Collection with no Filters as empty filters", async () => {
    const { chunks } = await openSearchWith({
      query: "grace",
      collections: [
        { collection: "writings", filters: { year: { to: 325 } } },
        { collection: "bible" },
      ],
    });

    expect(featureCalls(chunks)).toStrictEqual([
      {
        type: "featureCall",
        name: "search:start",
        args: {
          query: "grace",
          collections: [
            {
              collectionId: "writings",
              filters: { year: { kind: "range", from: null, to: 325 } },
            },
            { collectionId: "bible", filters: {} },
          ],
        },
      },
    ]);
  });

  it.each<[string, unknown]>([
    ["only a query", { query: "grace" }],
    ["an empty list of Collections", { query: "grace", collections: [] }],
  ])("with %s gives args of exactly { query }", async (_case, args) => {
    const { chunks } = await openSearchWith(args);

    expect(featureCalls(chunks)).toStrictEqual([
      { type: "featureCall", name: "search:start", args: { query: "grace" } },
    ]);
  });

  it.each<[string, unknown, string]>([
    [
      "an unknown Collection",
      { query: "grace", collections: [{ collection: "sefaria" }] },
      "there is no Collection `sefaria`; there are `writings`, `bible`.",
    ],
    [
      "an unknown Filter key",
      {
        query: "grace",
        collections: [{ collection: "writings", filters: { colour: "red" } }],
      },
      "`writings` has no Filter `colour`; it has `author`, `era`, `year`, `work`.",
    ],
    [
      "an unknown choice value",
      {
        query: "grace",
        collections: [{ collection: "writings", filters: { era: "medieval" } }],
      },
      "`era` has no value `medieval`; it has `ante-nicene`, `nicene`.",
    ],
    [
      "a choice that is not text",
      {
        query: "grace",
        collections: [{ collection: "writings", filters: { author: 7 } }],
      },
      "`author` takes one value, as text.",
    ],
    [
      "a range with no ends",
      {
        query: "grace",
        collections: [{ collection: "writings", filters: { year: {} } }],
      },
      '`year` takes `{ "from": <number>, "to": <number> }`, with at least one of them, and `from` not above `to`.',
    ],
    [
      "a range whose from is above its to",
      {
        query: "grace",
        collections: [
          { collection: "writings", filters: { year: { from: 430, to: 350 } } },
        ],
      },
      '`year` takes `{ "from": <number>, "to": <number> }`, with at least one of them, and `from` not above `to`.',
    ],
    [
      "a blank text",
      {
        query: "grace",
        collections: [{ collection: "writings", filters: { work: "  " } }],
      },
      "`work` takes text that is not blank.",
    ],
    [
      "a Collection named twice",
      {
        query: "grace",
        collections: [{ collection: "bible" }, { collection: "bible" }],
      },
      "the Collection `bible` is named twice; name each once.",
    ],
    [
      "Collections that are not a list",
      { query: "grace", collections: "writings" },
      '`collections` must be a list of `{ "collection": <ID>, "filters": { <key>: <value> } }`.',
    ],
  ])(
    "refuses %s, naming the problem and what is allowed, with no Feature Call",
    async (_case, args, reason) => {
      const { chunks, inputs } = await openSearchWith(args);

      expect(featureCalls(chunks)).toStrictEqual([]);
      expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
      expect(inputs[1]?.messages.at(-1)).toMatchObject({
        role: "tool",
        text: `That call was refused: ${reason}`,
      });
    },
  );

  it("refuses a Collection named when the API sent none, and says to call with only a query", async () => {
    const { chunks, inputs } = await openSearchWith(
      { query: "grace", collections: [{ collection: "writings" }] },
      [],
    );

    expect(featureCalls(chunks)).toStrictEqual([]);
    expect(inputs[1]?.messages.at(-1)).toMatchObject({
      role: "tool",
      text: "That call was refused: there are no Collections to name now; call `open_search` with only a `query`.",
    });
  });
});
