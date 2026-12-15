import { fakeSorenPassages, startFakeSoren } from "@nanite/service-assistant";
import type { AssistantMessage, Part, ReplyChunk } from "@nanite/use-cases";
import { describe, expect, it, onTestFinished } from "vitest";
import {
  asking,
  assistantOnTheApi,
  createdAt,
  replyTo,
} from "./test/assistantContract";

// Lookups through the API from the Assistant service, whose library is the
// fake Soren MCP server, and a Citation of what they returned.
// `httpAssistantApi.contract.test.ts` checks that the adapter uses every route
// it owns.
const used = new Set<string>();

const { confessions, verse } = fakeSorenPassages;

/** The fake Soren MCP server, stopped when the test ends. */
async function fakeSoren() {
  const soren = await startFakeSoren();
  onTestFinished(() => soren.stop());
  return soren;
}

/** The text the Reply streams, every delta joined. */
function streamedText(chunks: readonly ReplyChunk[]): string {
  return chunks
    .map((chunk) => (chunk.type === "textDelta" ? chunk.text : ""))
    .join("");
}

/** What the fake Model's `look up grace` looked up, with no sources named. */
const graceLookup = {
  label: "Searched “grace” in the library: 217 matches",
  ok: true,
  passages: [confessions, verse],
} as const;

describe("httpAssistantApi on the API and the Assistant service: the library", () => {
  it("streams a Lookup, then a Citation of a Passage it returned", async () => {
    const soren = await fakeSoren();
    const { assistant } = await assistantOnTheApi(used, {
      sorenMcpUrl: soren.url,
    });

    const chunks = await replyTo(assistant, asking("look up grace"));

    expect(chunks).toContainEqual({ type: "lookup", ...graceLookup });
    expect(streamedText(chunks)).toContain(
      `[${confessions.where}](passage:${confessions.id})`,
    );
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });

  it("takes a Reply whose Lookups come back as the previous Message", async () => {
    const soren = await fakeSoren();
    const { assistant } = await assistantOnTheApi(used, {
      sorenMcpUrl: soren.url,
    });
    const first = asking("look up grace");
    await replyTo(assistant, first);
    const parts: Part[] = [{ kind: "lookup", ...graceLookup }];
    const previous: AssistantMessage = {
      id: first.replyId,
      role: "assistant",
      parts,
      createdAt,
      outcome: { state: "finished" },
    };

    const chunks = await replyTo(
      assistant,
      asking("thanks", { conversationId: first.conversationId, previous }),
    );

    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });
});
