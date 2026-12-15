// `open_search` over the Collections the API sends: the envelope's
// Collections, and the tool's schema, the system prompt and the fake Model's
// `search for <q> in <collection>` built on them. The checks of a call are in
// `open-search-calls.test.ts`.
import { describe, expect, it } from "vitest";
import { freshDatabase } from "./database";
import { at, collections, offeredTool } from "./openSearch";
import {
  assistantOn,
  chunksOf,
  envelope,
  postReply,
  recordingModel,
  says,
} from "./support";

const ok = 200;

describe("the envelope's Collections", () => {
  it("accepts a Collection with a Filter of a kind it does not know, and offers the Model no such Filter", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));
    const [writings] = collections;
    const sent = [
      {
        ...writings,
        filters: [
          { kind: "colour", key: "shade", label: "Shade" },
          ...(writings?.filters ?? []),
        ],
      },
    ];

    const response = await postReply(
      assistantOn(pool, model),
      envelope("Hello", { collections: sent }),
    );

    expect(response.status).toBe(ok);
    await chunksOf(response);
    const tool = offeredTool(inputs[0]?.tools);
    const filters = at(
      tool.parameters,
      "properties",
      "collections",
      "items",
      "anyOf",
      0,
      "properties",
      "filters",
      "properties",
    );
    expect(Object.keys(filters as object)).toStrictEqual([
      "author",
      "era",
      "year",
      "work",
    ]);
    expect(JSON.stringify(tool.parameters)).not.toContain("shade");
    expect(inputs[0]?.systemPrompt).not.toContain("Shade");
  });

  it("drops a Collection it cannot read, and keeps the first of a repeated ID", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));
    const sent = [
      { label: "No ID", description: "", filters: [] },
      ...collections,
      { ...collections[1], label: "Another Bible" },
    ];

    const response = await postReply(
      assistantOn(pool, model),
      envelope("Hello", { collections: sent }),
    );

    expect(response.status).toBe(ok);
    await chunksOf(response);
    expect(
      at(
        offeredTool(inputs[0]?.tools).parameters,
        "properties",
        "collections",
        "items",
        "properties",
        "collection",
        "enum",
      ),
    ).toStrictEqual(["writings", "bible"]);
    expect(inputs[0]?.systemPrompt).not.toContain("Another Bible");
  });

  it("reads an envelope with no Collections (an older API) as none: the Model is offered only a query", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));

    const response = await postReply(
      assistantOn(pool, model),
      envelope("Hello"),
    );

    expect(response.status).toBe(ok);
    await chunksOf(response);
    expect(offeredTool(inputs[0]?.tools).parameters).toStrictEqual({
      type: "object",
      properties: {
        query: {
          type: "string",
          minLength: 1,
          description: "What to search for",
        },
      },
      required: ["query"],
      additionalProperties: false,
    });
  });
});

describe("the open_search tool's schema", () => {
  it("lists the Collection IDs, and each fixed choice's values, as enums", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));

    await chunksOf(
      await postReply(
        assistantOn(pool, model),
        envelope("Hello", { collections }),
      ),
    );

    const tool = offeredTool(inputs[0]?.tools);
    expect(tool.name).toBe("open_search");
    const items = at(tool.parameters, "properties", "collections", "items");
    expect(at(items, "properties", "collection", "enum")).toStrictEqual([
      "writings",
      "bible",
    ]);
    const writings = at(items, "anyOf", 0, "properties");
    const bible = at(items, "anyOf", 1, "properties");
    expect(at(writings, "collection")).toStrictEqual({ const: "writings" });
    expect(at(writings, "filters", "properties", "era", "enum")).toStrictEqual([
      "ante-nicene",
      "nicene",
    ]);
    expect(
      at(writings, "filters", "properties", "author", "enum"),
    ).toBeUndefined();
    expect(at(writings, "filters", "properties", "author", "type")).toBe(
      "string",
    );
    expect(at(writings, "filters", "properties", "year")).toMatchObject({
      type: "object",
      properties: {
        from: { type: "number", minimum: 1, maximum: 1930 },
        to: { type: "number", minimum: 1, maximum: 1930 },
      },
    });
    expect(at(writings, "filters", "properties", "work", "type")).toBe(
      "string",
    );
    expect(at(bible, "collection")).toStrictEqual({ const: "bible" });
    expect(
      at(bible, "filters", "properties", "translation", "enum"),
    ).toStrictEqual(["niv", "nrsvue"]);
    expect(at(tool.parameters, "required")).toStrictEqual(["query"]);
  });
});

describe("the system prompt", () => {
  it("names each Collection's label and ID and its Filters, and open_search, and is not limited to 1930", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));

    await chunksOf(
      await postReply(
        assistantOn(pool, model),
        envelope("Hello", { collections }),
      ),
    );

    const prompt = inputs[0]?.systemPrompt ?? "";
    expect(prompt).toContain("`open_search`");
    expect(prompt).not.toContain("up to about 1930");
    expect(prompt).toContain(
      [
        "## Collections",
        "",
        "- Writings (`writings`): The Church Fathers and later Christian writers.",
        "  - Author (`author`, a choice): Books credited to one person.",
        "  - Era (`era`, one of `ante-nicene` (Before Nicaea), `nicene` (After Nicaea))",
        '  - Year (`year`, a range from 1 to 1930, as `{ "from", "to" }`)',
        "  - Work (`work`, text)",
        "- Bible translations (`bible`): CEB, NET, NIV and NRSVUE, one passage per verse.",
        "  - Translation (`translation`, one of `niv` (NIV), `nrsvue` (NRSVUE))",
      ].join("\n"),
    );
  });

  it("says no Collection can be named when the API sent none", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));

    await chunksOf(
      await postReply(
        assistantOn(pool, model),
        envelope("Hello", { collections: [] }),
      ),
    );

    expect(inputs[0]?.systemPrompt).toContain(
      "## Collections\n\nNone can be named now: Search's Collections are unavailable. Call `open_search` with only a `query`.",
    );
  });
});

describe("the fake Model", () => {
  it.each<[string, string, unknown]>([
    ["is not a Collection ID", "faith in Christ", collections],
    ["is an ID, but no Collections were sent", "grace in bible", []],
  ])(
    "searches the whole text when the word after `in` %s",
    async (_case, text, sent) => {
      const pool = await freshDatabase();

      const chunks = await chunksOf(
        await postReply(
          assistantOn(pool),
          envelope(`search for ${text}`, { collections: sent }),
        ),
      );

      expect(chunks).toContainEqual({
        type: "textDelta",
        text: `Searching for “${text}”.`,
      });
      expect(chunks).toContainEqual({
        type: "featureCall",
        name: "search:start",
        args: { query: text },
      });
    },
  );

  it("answers `search for <q> in <collection>` by opening Search on that Collection", async () => {
    const pool = await freshDatabase();

    const chunks = await chunksOf(
      await postReply(
        assistantOn(pool),
        envelope("search for grace in bible", { collections }),
      ),
    );

    expect(chunks).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Searching for “grace”." },
      { type: "partFinished" },
      {
        type: "featureCall",
        name: "search:start",
        args: {
          query: "grace",
          collections: [{ collectionId: "bible", filters: {} }],
        },
      },
      { type: "finished" },
    ]);
  });
});
