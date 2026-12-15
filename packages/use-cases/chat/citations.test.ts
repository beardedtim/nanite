import { describe, expect, it } from "vitest";
import { citedAmong, lookedUpPassages } from "./citations";
import type { LookupPassage, Message, Part } from "./conversation";

const createdAt = "2026-12-14T10:00:00.000Z";

const confessions: LookupPassage = {
  collectionId: "ccel",
  id: "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
  where: "Confessions › Book I › Chapter 1",
};

const john: LookupPassage = {
  collectionId: "bible",
  id: "4d61930e-18b5-5c19-9f8a-53f8d837810b",
  where: "John 3:16 (CEB)",
};

function lookup(...passages: LookupPassage[]): Part {
  return { kind: "lookup", label: "Searched", ok: true, passages };
}

function reply(id: string, ...parts: Part[]): Message {
  return {
    id,
    role: "assistant",
    parts,
    createdAt,
    outcome: { state: "finished" },
  };
}

function question(id: string, text: string): Message {
  return { id, role: "user", parts: [{ kind: "text", text }], createdAt };
}

/** The Passage `id` names among every Lookup in `messages`, as the app resolves it. */
function cited(messages: readonly Message[], id: string) {
  return citedAmong(lookedUpPassages(messages), id);
}

describe("citedAmong over lookedUpPassages", () => {
  it("finds a Passage any Lookup in the Conversation returned, in an earlier Reply too", () => {
    const messages = [
      question("m1", "grace?"),
      reply("m2", lookup(confessions, john), {
        kind: "text",
        text: "Here.",
      }),
      question("m3", "more?"),
      reply("m4", { kind: "text", text: "See above." }),
    ];

    expect(cited(messages, john.id)).toStrictEqual(john);
    expect(cited(messages, confessions.id)).toStrictEqual(confessions);
  });

  it("ignores the case of the ID, and gives the Passage as the Lookup gave it", () => {
    const messages = [reply("m1", lookup(confessions))];

    expect(cited(messages, confessions.id.toUpperCase())).toStrictEqual(
      confessions,
    );
  });

  it("finds nothing for an ID no Lookup returned", () => {
    const messages = [
      reply("m1", lookup(confessions), {
        kind: "text",
        text: `[x](passage:${john.id})`,
      }),
    ];

    expect(cited(messages, john.id)).toBeUndefined();
    expect(cited([], john.id)).toBeUndefined();
  });

  it("reads only Lookups, not a failed one's empty Passages nor other Parts", () => {
    const messages = [
      reply(
        "m1",
        { kind: "lookup", label: "Could not search", ok: false, passages: [] },
        { kind: "featureCall", name: "search:start", args: { query: john.id } },
      ),
    ];

    expect(cited(messages, john.id)).toBeUndefined();
  });

  it("gives the latest Lookup's Passage when two returned the same ID", () => {
    const moved = { ...confessions, where: "Confessions 1.1" };
    const messages = [
      reply("m1", lookup(confessions)),
      reply("m2", lookup(moved)),
    ];

    expect(cited(messages, confessions.id)).toStrictEqual(moved);
  });
});

describe("lookedUpPassages", () => {
  it("lists every Lookup's Passages, latest first, and the same list while no Lookup is added", () => {
    const before = [
      reply("m1", lookup(confessions)),
      reply("m2", lookup(john), { kind: "text", text: "So" }),
    ];
    const streamedOn = [
      ...before,
      reply("m3", { kind: "text", text: "More text" }),
    ];

    expect(lookedUpPassages(before)).toStrictEqual([john, confessions]);
    expect(lookedUpPassages(streamedOn)).toStrictEqual(
      lookedUpPassages(before),
    );
    expect(citedAmong(lookedUpPassages(before), john.id.toUpperCase())).toBe(
      john,
    );
  });
});
