// What the Model reads of a good answer, Soren's own JSON as sent, and a
// Soren whose tools are none of the contract's.
import { describe, expect, it } from "vitest";
import { freshDatabase } from "./database";
import {
  assistantWithLibrary,
  callOnce,
  fakeSoren,
  offeredNames,
  toolResult,
} from "./library";
import { answer, fakeSorenAnswer } from "./sorenMcpAnswers";
import { chunksOf, envelope, postReply, recordingModel, says } from "./support";

const args = { query: "grace", sources: [{ source: "ccel" }] };

/** The fake's own answer to the search, with a key the contract does not name. */
function withAddedKey(): Record<string, unknown> {
  return {
    ...fakeSorenAnswer("search_passages", args).structuredContent,
    added: "Soren's new field",
  };
}

describe("a good answer", () => {
  it("reads to the Model as Soren sent it, keys Soren added included", async () => {
    const sent = withAddedKey();
    const soren = await fakeSoren({ answer: () => answer(sent) });

    const { inputs, chunks } = await callOnce(
      soren.url,
      "search_passages",
      args,
    );

    expect(toolResult(inputs[1])).toBe(JSON.stringify(sent));
    expect(chunks).toContainEqual(
      expect.objectContaining({
        type: "lookup",
        label: "Searched “grace” in Writings: 214 matches",
      }),
    );
  });

  it("with no structured content, reads to the Model as its text block, unchanged", async () => {
    const text = JSON.stringify(withAddedKey(), undefined, 2);
    const soren = await fakeSoren({
      answer: () => ({ content: [{ type: "text", text }] }),
    });

    const { inputs } = await callOnce(soren.url, "search_passages", args);

    expect(toolResult(inputs[1])).toBe(text);
  });
});

describe("a Soren that lists none of the contract's tools", () => {
  it("counts as not read: `open_search` only, and the prompt says the library cannot be reached", async () => {
    const soren = await fakeSoren({ noContractTools: true });
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));

    await chunksOf(
      await postReply(
        assistantWithLibrary(pool, model, soren.url),
        envelope("Hi"),
      ),
    );

    expect(offeredNames(inputs[0])).toStrictEqual(["open_search"]);
    expect(inputs[0]?.systemPrompt).toContain(
      "The library cannot be reached now",
    );
  });
});
