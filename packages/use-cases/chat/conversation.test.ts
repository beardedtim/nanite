import { describe, expect, it } from "vitest";
import { conversationSchema, emptyConversation } from "./conversation";

const at = "2026-12-09T10:00:00.000Z";

const conversation = {
  id: "c-1",
  messages: [
    {
      id: "m-1",
      role: "user",
      parts: [{ kind: "text", text: "Hi" }],
      createdAt: at,
    },
    {
      id: "m-2",
      role: "assistant",
      parts: [{ kind: "text", text: "Hello" }],
      createdAt: at,
      outcome: { state: "failed", error: "Could not finish." },
    },
  ],
  status: "idle",
  lifecycle: "archived",
};

describe("conversationSchema", () => {
  it("accepts a Conversation as plain JSON", () => {
    expect(conversationSchema.parse(conversation)).toStrictEqual(conversation);
  });

  it("accepts an empty Conversation", () => {
    expect(conversationSchema.safeParse(emptyConversation("c-1")).success).toBe(
      true,
    );
  });

  it("accepts an Assistant Message with a Feature Call Part", () => {
    const withCall = {
      ...conversation,
      messages: [
        {
          ...conversation.messages[1],
          parts: [
            {
              kind: "featureCall",
              name: "search:start",
              args: { query: "grace", page: 2, filters: { era: null } },
            },
          ],
        },
      ],
    };

    expect(conversationSchema.parse(withCall)).toStrictEqual(withCall);
  });

  it("accepts an Assistant Message with Lookup Parts, one failed", () => {
    const withLookups = {
      ...conversation,
      messages: [
        {
          ...conversation.messages[1],
          parts: [
            {
              kind: "lookup",
              label: "Read Confessions › Book I › Chapter 1",
              ok: true,
              passages: [
                {
                  collectionId: "writings",
                  id: "0b6e2f1c-6f43-4a3c-9a55-1f1d2b0c9e01",
                  where: "Confessions › Book I › Chapter 1",
                },
              ],
            },
            {
              kind: "lookup",
              label: "Could not search the library",
              ok: false,
              passages: [],
            },
          ],
        },
      ],
    };

    expect(conversationSchema.parse(withLookups)).toStrictEqual(withLookups);
  });

  it.each([
    ["a Part of an unknown kind", { kind: "hologram" }],
    [
      "a Lookup without passages",
      { kind: "lookup", label: "Looked at what the library holds", ok: true },
    ],
    [
      "a Lookup whose ok is not a boolean",
      { kind: "lookup", label: "Searched", ok: "yes", passages: [] },
    ],
    [
      "a Lookup with a Passage missing where it sits",
      {
        kind: "lookup",
        label: "Searched",
        ok: true,
        passages: [{ collectionId: "writings", id: "p-1" }],
      },
    ],
    ["a text Part without text", { kind: "text" }],
    [
      "a Feature Call with a name that is not namespace:verb",
      { kind: "featureCall", name: "search", args: {} },
    ],
    [
      "a Feature Call with a name in capitals",
      { kind: "featureCall", name: "Search:Start", args: {} },
    ],
    [
      "a Feature Call whose args are not an object",
      { kind: "featureCall", name: "search:start", args: ["grace"] },
    ],
    [
      "a Feature Call without args",
      { kind: "featureCall", name: "search:start" },
    ],
  ])("rejects %s", (_, part) => {
    const invalid = {
      ...conversation,
      messages: [{ ...conversation.messages[0], parts: [part] }],
    };

    expect(conversationSchema.safeParse(invalid).success).toBe(false);
  });

  it.each(["waiting", "streaming"])(
    "accepts a Reply in progress that is %s",
    (phase) => {
      const inProgress = {
        ...conversation,
        messages: [
          {
            ...conversation.messages[1],
            outcome: { state: "replying", phase },
          },
        ],
        status: "replying",
      };

      expect(conversationSchema.parse(inProgress)).toStrictEqual(inProgress);
    },
  );

  it.each([
    ["without a phase", { state: "replying" }],
    ["in a phase it does not know", { state: "replying", phase: "dialing" }],
  ])("rejects a Reply in progress %s", (_, outcome) => {
    const invalid = {
      ...conversation,
      messages: [{ ...conversation.messages[1], outcome }],
    };

    expect(conversationSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects an Assistant Message without an outcome", () => {
    const { outcome: _, ...noOutcome } = conversation.messages[1] as {
      outcome: unknown;
    };

    expect(
      conversationSchema.safeParse({ ...conversation, messages: [noOutcome] })
        .success,
    ).toBe(false);
  });
});
