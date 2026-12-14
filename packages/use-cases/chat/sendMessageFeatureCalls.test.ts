import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import type { ReplyChunk } from "./ports";
import { folded, reply, requested, saying, send, started } from "./testChat";

const searchStart = {
  type: "featureCall",
  name: "search:start",
  args: { query: "grace" },
} as const satisfies ReplyChunk;

describe("sendMessage: Feature Calls", () => {
  it("closes the open text Part, adds the Feature Call next, and starts a new text Part after it", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Searching." },
      searchStart,
      { type: "textDelta", text: "Done." },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "partStarted", ...reply, index: 0, kind: "text" },
      { type: "textDelta", ...reply, index: 0, text: "Searching." },
      { type: "partFinished", ...reply, index: 0 },
      {
        type: "featureCalled",
        ...reply,
        index: 1,
        name: "search:start",
        args: { query: "grace" },
      },
      { type: "partStarted", ...reply, index: 2, kind: "text" },
      { type: "textDelta", ...reply, index: 2, text: "Done." },
      { type: "partFinished", ...reply, index: 2 },
      { type: "replyFinished", ...reply },
    ]);
    expect(folded(events).messages[1]?.parts).toStrictEqual([
      { kind: "text", text: "Searching." },
      { kind: "featureCall", name: "search:start", args: { query: "grace" } },
      { kind: "text", text: "Done." },
    ]);
  });

  it("starts the Reply on a Feature Call that comes first", async () => {
    const { assistant } = saying(searchStart, { type: "finished" });

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      {
        type: "featureCalled",
        ...reply,
        index: 0,
        name: "search:start",
        args: { query: "grace" },
      },
      { type: "replyFinished", ...reply },
    ]);
  });

  it("keeps args that are any JSON object", async () => {
    const args = {
      query: "grace",
      filters: { era: null, traditions: ["Latin"] },
    };
    const { assistant } = saying(
      { type: "featureCall", name: "search:start", args },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(folded(events).messages[1]?.parts).toStrictEqual([
      { kind: "featureCall", name: "search:start", args },
    ]);
  });

  it.each([
    ["a name with no verb", { name: "search", args: {} }],
    ["a name with capitals", { name: "Search:start", args: {} }],
    ["a name with spaces", { name: "search: start", args: {} }],
    ["an empty name", { name: "", args: {} }],
    ["args that are an array", { name: "search:start", args: ["grace"] }],
    ["args that are a string", { name: "search:start", args: "grace" }],
    ["args that are null", { name: "search:start", args: null }],
    [
      "args holding a value that is not JSON",
      { name: "search:start", args: { query: () => "grace" } },
    ],
  ])(
    "skips a Feature Call with %s, keeping later Parts in step",
    async (_, call) => {
      const { assistant } = saying(
        { type: "textDelta", text: "Before" },
        { type: "featureCall", ...call } as unknown as ReplyChunk,
        { type: "textDelta", text: "After" },
        searchStart,
        { type: "finished" },
      );

      const { events } = await drain(send(assistant));

      expect(events).toStrictEqual([
        ...requested,
        ...started,
        { type: "partStarted", ...reply, index: 0, kind: "text" },
        { type: "textDelta", ...reply, index: 0, text: "Before" },
        { type: "partFinished", ...reply, index: 0 },
        { type: "partStarted", ...reply, index: 1, kind: "text" },
        { type: "textDelta", ...reply, index: 1, text: "After" },
        { type: "partFinished", ...reply, index: 1 },
        {
          type: "featureCalled",
          ...reply,
          index: 2,
          name: "search:start",
          args: { query: "grace" },
        },
        { type: "replyFinished", ...reply },
      ]);
      expect(
        folded(events).messages[1]?.parts.map((part) => part.kind),
      ).toStrictEqual(["text", "text", "featureCall"]);
    },
  );

  it("ends a skipped unknown Part at a Feature Call, so text after it is kept", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "hologram" } as unknown as ReplyChunk,
      { type: "textDelta", text: "unseen" },
      searchStart,
      { type: "textDelta", text: "after" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      {
        type: "featureCalled",
        ...reply,
        index: 0,
        name: "search:start",
        args: { query: "grace" },
      },
      { type: "partStarted", ...reply, index: 1, kind: "text" },
      { type: "textDelta", ...reply, index: 1, text: "after" },
      { type: "partFinished", ...reply, index: 1 },
      { type: "replyFinished", ...reply },
    ]);
    expect(folded(events).messages[1]?.parts).toStrictEqual([
      { kind: "featureCall", name: "search:start", args: { query: "grace" } },
      { kind: "text", text: "after" },
    ]);
  });

  it("numbers consecutive Feature Calls in order, skipping a malformed one between them", async () => {
    const { assistant } = saying(
      searchStart,
      { type: "featureCall", name: "Bad Name", args: {} },
      { type: "featureCall", name: "notes:open", args: { id: "n-1" } },
      { type: "textDelta", text: "Then" },
      { type: "featureCall", name: "search:start", args: { query: "prayer" } },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      {
        type: "featureCalled",
        ...reply,
        index: 0,
        name: "search:start",
        args: { query: "grace" },
      },
      {
        type: "featureCalled",
        ...reply,
        index: 1,
        name: "notes:open",
        args: { id: "n-1" },
      },
      { type: "partStarted", ...reply, index: 2, kind: "text" },
      { type: "textDelta", ...reply, index: 2, text: "Then" },
      { type: "partFinished", ...reply, index: 2 },
      {
        type: "featureCalled",
        ...reply,
        index: 3,
        name: "search:start",
        args: { query: "prayer" },
      },
      { type: "replyFinished", ...reply },
    ]);
    expect(folded(events).messages[1]?.parts).toStrictEqual([
      { kind: "featureCall", name: "search:start", args: { query: "grace" } },
      { kind: "featureCall", name: "notes:open", args: { id: "n-1" } },
      { kind: "text", text: "Then" },
      { kind: "featureCall", name: "search:start", args: { query: "prayer" } },
    ]);
  });

  it("starts the Reply on a malformed Feature Call that comes first, adding no Part", async () => {
    const { assistant } = saying(
      { type: "featureCall", name: "search", args: {} },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "replyFinished", ...reply },
    ]);
    expect(folded(events).messages[1]?.parts).toStrictEqual([]);
  });

  it("skips a Feature Call opened as a streamed Part, and its deltas", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "featureCall" } as unknown as ReplyChunk,
      { type: "textDelta", text: "unseen" },
      { type: "partFinished" },
      { type: "textDelta", text: "kept" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "partStarted", ...reply, index: 0, kind: "text" },
      { type: "textDelta", ...reply, index: 0, text: "kept" },
      { type: "partFinished", ...reply, index: 0 },
      { type: "replyFinished", ...reply },
    ]);
  });
});
