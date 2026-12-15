import { describe, expect, it } from "vitest";
import { checkSoren } from "../src/library/sorenCheck";
import { fakeSoren } from "./library";
import { answer, fakeSorenAnswer } from "./sorenMcpAnswers";
import { fakeSorenPassages } from "./sorenMcpCorpus";

const { confessions } = fakeSorenPassages;

/** The line for a `read_passage` answer with no `by`. */
const readWithoutBy = /^FAIL {2}read_passage .*by/su;

/** Long enough for a Soren that answers 503 at once. */
const shortTimeLimitMs = 1000;

/** Checks the Soren at `url`, keeping what it says. */
async function check(url: string, timeLimitMs?: number) {
  const lines: string[] = [];
  const failed = await checkSoren({
    url,
    say: (line) => lines.push(line),
    ...(timeLimitMs === undefined ? {} : { timeLimitMs }),
  });
  return { failed, lines };
}

describe("the Soren check", () => {
  it("passes a Soren that answers as the contract says, calling each tool with its examples", async () => {
    const soren = await fakeSoren();

    const { failed, lines } = await check(soren.url);

    expect(failed).toStrictEqual([]);
    expect(lines.at(-1)).toBe("Soren matches the contract.");
    expect(soren.calls).toStrictEqual([
      { name: "search_passages", arguments: { query: "grace" } },
      { name: "read_passage", arguments: { id: confessions.id } },
      { name: "find_authors", arguments: { name: "augustin" } },
      { name: "describe_corpus", arguments: {} },
    ]);
  });

  it("fails, naming the tool, when an answer leaves out a field nanite reads", async () => {
    const soren = await fakeSoren({
      answer: (call) => {
        if (call.name !== "read_passage") {
          // The fake's own answer.
          return;
        }
        const { by: _by, ...rest } =
          fakeSorenAnswer(call.name, call.arguments).structuredContent ?? {};
        return answer(rest);
      },
    });

    const { failed, lines } = await check(soren.url);

    expect(failed).toStrictEqual(["read_passage"]);
    expect(lines).toContainEqual(expect.stringMatching(readWithoutBy));
    expect(lines.at(-1)).toBe(
      "Soren does not match the contract: read_passage.",
    );
  });

  it("fails when Soren sends no instructions, or an error for a call", async () => {
    const soren = await fakeSoren({
      instructions: null,
      answer: (call) =>
        call.name === "search_passages"
          ? fakeSorenAnswer(call.name, { query: "grace", mode: "nonsense" })
          : undefined,
    });

    const { failed } = await check(soren.url);

    expect(failed).toStrictEqual([
      "instructions",
      "search_passages",
      "read_passage",
    ]);
  });

  it("fails every step when Soren cannot be reached", async () => {
    const soren = await fakeSoren();
    soren.setDown(true);

    const { failed } = await check(soren.url, shortTimeLimitMs);

    expect(failed).toStrictEqual([
      "instructions",
      "tools",
      "search_passages",
      "read_passage",
      "find_authors",
      "describe_corpus",
    ]);
  });
});
