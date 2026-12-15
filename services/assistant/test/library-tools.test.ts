// Soren's library tools, on a fake Soren MCP server: which tools the Model is
// offered and what its prompt says, what it reads of each answer, and the
// Lookup each call adds to the Reply.
import { describe, expect, it } from "vitest";
import { freshDatabase } from "./database";
import { at } from "./openSearch";
import {
  assistantWithLibrary,
  callOnce,
  fakeSoren,
  lookups,
  offeredNames,
  toolResult,
} from "./library";
import { answer, fakeSorenAnswer } from "./sorenMcpAnswers";
import {
  fakeSorenInstructions,
  fakeSorenTools,
  missingPassageId,
} from "./sorenMcpCorpus";
import {
  assistantOn,
  chunksOf,
  envelope,
  postReply,
  recordingModel,
  says,
} from "./support";

/** `schema` as the Model is offered it: with no `pattern` anywhere. */
function withoutPatterns(schema: unknown): unknown {
  return JSON.parse(
    JSON.stringify(schema, (key, value: unknown) =>
      key === "pattern" ? undefined : value,
    ),
  );
}

/** The link scheme of a citation. */
const passageScheme = "passage";

const libraryRules = [
  "How to use the library:",
  "- To answer a question, search and read the library yourself with its tools. Call `open_search` only when the User wants to browse passages themselves.",
  "- Read a Passage with `read_passage` before you quote it.",
  `- Cite every Passage you quote or rely on as \`[<where>](${passageScheme}:<id>)\`, using only IDs from your lookups.`,
  "- When the library has nothing on the question, say so.",
].join("\n");

const collectionsHeading = /## Collections\n\n/u;

/** `open_search` and Soren's four tools. */
const everyTool = 5;

const unreachableLine =
  "The library cannot be reached now, so you cannot search or read it in this Reply. When the User needs it, say so.";

const noLibraryLine =
  "There is no library to search or read in this Reply. Answer from what you know, and say that you could not check it in the library. Never write that you searched or opened anything you did not call a tool for.";

const unreadable = "That call failed: Soren's answer could not be read.";

/** A Reply whose Model only says hello, with the library at `url`. */
async function hello(url: string) {
  const pool = await freshDatabase();
  const { model, inputs } = recordingModel(() => says("Hello."));
  const chunks = await chunksOf(
    await postReply(assistantWithLibrary(pool, model, url), envelope("Hi")),
  );
  return { inputs, chunks };
}

describe("with no library", () => {
  it("offers the Model `open_search` only, and its prompt says it has no library to read", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));

    const chunks = await chunksOf(
      await postReply(assistantOn(pool, model), envelope("Hi")),
    );

    expect(offeredNames(inputs[0])).toStrictEqual(["open_search"]);
    expect(
      inputs[0]?.systemPrompt.endsWith(
        `\n\n## The library\n\n${noLibraryLine}`,
      ),
    ).toBe(true);
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });
});

describe("the library's tools and prompt", () => {
  it("offers no `pattern` at any depth: Together reads one as the whole string, so `\\S` allowed one character", async () => {
    const soren = await fakeSoren();

    const { inputs } = await hello(soren.url);

    const search = inputs[0]?.tools.find(
      ({ name }) => name === "search_passages",
    );
    expect(JSON.stringify(inputs[0]?.tools)).not.toContain('"pattern"');
    expect(at(search?.parameters, "properties", "query")).toStrictEqual({
      type: "string",
      minLength: 1,
    });
  });

  it("offers `open_search` and Soren's four tools, with Soren's own descriptions and schemas less their patterns, and not a fifth tool", async () => {
    const soren = await fakeSoren({ extraTool: true });

    const { inputs } = await hello(soren.url);

    expect(inputs[0]?.tools.slice(1)).toStrictEqual(
      fakeSorenTools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        parameters: withoutPatterns(tool.inputSchema),
      })),
    );
    expect(offeredNames(inputs[0])).toStrictEqual([
      "open_search",
      "search_passages",
      "read_passage",
      "find_authors",
      "describe_corpus",
    ]);
  });

  it("puts Soren's instructions, as they are, under `## The library`, then nanite's rules", async () => {
    const soren = await fakeSoren();

    const { inputs } = await hello(soren.url);

    expect(inputs[0]?.systemPrompt).toMatch(collectionsHeading);
    expect(
      inputs[0]?.systemPrompt.endsWith(
        `\n\n## The library\n\n${fakeSorenInstructions}\n\n${libraryRules}`,
      ),
    ).toBe(true);
  });

  it("without Soren's instructions, still offers the tools, and the section holds only nanite's rules", async () => {
    const soren = await fakeSoren({ instructions: null });

    const { inputs } = await hello(soren.url);

    expect(offeredNames(inputs[0])).toHaveLength(everyTool);
    expect(
      inputs[0]?.systemPrompt.endsWith(`\n\n## The library\n\n${libraryRules}`),
    ).toBe(true);
  });

  it.each([
    ["is not listening", "stopped"],
    ["answers every request 503", "down"],
  ])(
    "when Soren %s from the start, the Reply finishes with `open_search` only, and the prompt says the library cannot be reached",
    async (_case, how) => {
      const soren = await fakeSoren();
      if (how === "stopped") {
        await soren.stop();
      } else {
        soren.setDown(true);
      }

      const { inputs, chunks } = await hello(soren.url);

      expect(offeredNames(inputs[0])).toStrictEqual(["open_search"]);
      expect(
        inputs[0]?.systemPrompt.endsWith(
          `\n\n## The library\n\n${unreachableLine}`,
        ),
      ).toBe(true);
      expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
    },
  );
});

describe("a library call", () => {
  it("reads a good answer to the Model as its JSON", async () => {
    const soren = await fakeSoren();
    const args = { query: "grace", sources: [{ source: "ccel" }] };

    const { inputs } = await callOnce(soren.url, "search_passages", args);

    expect(toolResult(inputs[1])).toBe(
      JSON.stringify(
        fakeSorenAnswer("search_passages", args).structuredContent,
      ),
    );
    expect(soren.calls).toStrictEqual([
      { name: "search_passages", arguments: args },
    ]);
  });

  it.each([
    ["a field of the wrong type", answer({ total: "many", hits: [] })],
    [
      "no structured content and a text block that is not JSON",
      { content: [{ type: "text", text: "214 matches" }] },
    ],
    [
      "an error whose text is not the contract's",
      { isError: true, content: [{ type: "text", text: "Oops." }] },
    ],
  ])(
    "reads an answer with %s as unreadable, and adds a failed Lookup",
    async (_case, malformed) => {
      const soren = await fakeSoren({ answer: () => malformed });

      const { inputs, chunks } = await callOnce(soren.url, "search_passages", {
        query: "grace",
      });

      expect(toolResult(inputs[1])).toBe(unreadable);
      expect(lookups(chunks)).toStrictEqual([
        {
          type: "lookup",
          label: "Could not search the library",
          ok: false,
          passages: [],
        },
      ]);
      expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
    },
  );

  it.each([
    [
      "a `not_found` from `read_passage`",
      "read_passage",
      { id: missingPassageId },
    ],
    [
      "an `invalid_value` for a value a fixed-choice filter does not list",
      "search_passages",
      {
        query: "grace",
        sources: [{ source: "ccel", filters: { era: "patristic" } }],
      },
    ],
  ])(
    "passes %s to the Model as its message, and adds a failed Lookup",
    async (_case, name, args) => {
      const soren = await fakeSoren();
      const refused = fakeSorenAnswer(name, args);
      const [content] = refused.content;
      const { message } = JSON.parse(
        content?.type === "text" ? content.text : "",
      ).error as { message: string };

      const { inputs, chunks } = await callOnce(soren.url, name, args);

      expect(refused.isError).toBe(true);
      expect(toolResult(inputs[1])).toBe(message);
      expect(lookups(chunks)).toStrictEqual([
        {
          type: "lookup",
          label: "Could not search the library",
          ok: false,
          passages: [],
        },
      ]);
    },
  );

  it("passes an unknown author key on as a search that matches nothing, not an error", async () => {
    const soren = await fakeSoren();
    const args = {
      query: "grace",
      sources: [{ source: "ccel", filters: { author: "nobody" } }],
    };

    const { chunks } = await callOnce(soren.url, "search_passages", args);

    expect(lookups(chunks)).toStrictEqual([
      {
        type: "lookup",
        label: "Searched “grace” in Writings: 0 matches",
        ok: true,
        passages: [],
      },
    ]);
  });

  it("refuses arguments that are not a JSON object, with a failed Lookup, and never reaches Soren", async () => {
    const soren = await fakeSoren();

    const { inputs, chunks } = await callOnce(soren.url, "search_passages", [
      "grace",
    ]);

    expect(toolResult(inputs[1])).toBe(
      "That call was refused: its arguments are not a JSON object.",
    );
    expect(lookups(chunks)).toHaveLength(1);
    expect(soren.calls).toStrictEqual([]);
  });
});
