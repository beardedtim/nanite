import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import type { ReplyChunk } from "./ports";
import { folded, reply, requested, saying, send, started } from "./testChat";

const passage = {
  collectionId: "writings",
  id: "0b6e2f1c-6f43-4a3c-9a55-1f1d2b0c9e01",
  where: "Confessions › Book I › Chapter 1",
} as const;

const searched = {
  type: "lookup",
  label: "Searched “grace” in Writings: 214 matches",
  ok: true,
  passages: [passage],
} as const satisfies ReplyChunk;

const failedLookup = {
  type: "lookup",
  label: "Could not search the library",
  ok: false,
  passages: [],
} as const satisfies ReplyChunk;

describe("sendMessage: Lookups", () => {
  it("closes the open Part, appends the Lookup Part next, and starts a new text Part after it", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "thinking" },
      { type: "textDelta", text: "Look it up." },
      searched,
      { type: "textDelta", text: "Grace is a gift." },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "partStarted", ...reply, index: 0, kind: "thinking" },
      { type: "textDelta", ...reply, index: 0, text: "Look it up." },
      { type: "partFinished", ...reply, index: 0 },
      {
        type: "lookedUp",
        ...reply,
        index: 1,
        label: "Searched “grace” in Writings: 214 matches",
        ok: true,
        passages: [passage],
      },
      { type: "partStarted", ...reply, index: 2, kind: "text" },
      { type: "textDelta", ...reply, index: 2, text: "Grace is a gift." },
      { type: "partFinished", ...reply, index: 2 },
      { type: "replyFinished", ...reply },
    ]);
    expect(folded(events).messages[1]?.parts).toStrictEqual([
      { kind: "thinking", text: "Look it up." },
      {
        kind: "lookup",
        label: "Searched “grace” in Writings: 214 matches",
        ok: true,
        passages: [passage],
      },
      { kind: "text", text: "Grace is a gift." },
    ]);
  });

  it("keeps a failed Lookup, and Lookups in a row, in order", async () => {
    const { assistant } = saying(searched, failedLookup, { type: "finished" });

    const { events } = await drain(send(assistant));

    expect(folded(events).messages[1]?.parts).toStrictEqual([
      {
        kind: "lookup",
        label: "Searched “grace” in Writings: 214 matches",
        ok: true,
        passages: [passage],
      },
      {
        kind: "lookup",
        label: "Could not search the library",
        ok: false,
        passages: [],
      },
    ]);
  });

  it.each([
    ["no label", { ok: true, passages: [] }],
    ["an ok that is not a boolean", { label: "Searched", ok: 1, passages: [] }],
    ["passages that are not a list", { label: "Searched", ok: true }],
    [
      "a Passage with no Collection",
      { label: "Searched", ok: true, passages: [{ id: "p-1", where: "Here" }] },
    ],
  ])(
    "skips a Lookup with %s, keeping later Parts in step",
    async (_, lookup) => {
      const { assistant } = saying(
        { type: "lookup", ...lookup } as unknown as ReplyChunk,
        searched,
        { type: "finished" },
      );

      const { events } = await drain(send(assistant));

      expect(events).toStrictEqual([
        ...requested,
        ...started,
        {
          type: "lookedUp",
          ...reply,
          index: 0,
          label: "Searched “grace” in Writings: 214 matches",
          ok: true,
          passages: [passage],
        },
        { type: "replyFinished", ...reply },
      ]);
    },
  );
});
