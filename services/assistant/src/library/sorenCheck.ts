// Checks a Soren MCP server against the contract nanite reads, with the
// contract's own examples: its `instructions`, its four tools, and an answer
// from each, read with the schemas in `sorenWire.ts`. `task
// assistant:soren-check` runs it (`src/sorenCheckMain.ts`). It is the one place
// nanite and the real Soren are checked against each other.
import {
  callTool,
  type Found,
  ok,
  plural,
  readListing,
  type Soren,
  wrong,
} from "./sorenCheckSteps";
import { answerSchemas } from "./sorenWire";

/** How long each step has, as a tool call has in a Reply: 10 seconds. */
const defaultTimeLimitMs = 10_000;

/** The contract's examples: a query, and an author's name. */
const exampleQuery = "grace";
const exampleName = "augustin";

/** Searches the example query; the first hit's ID is what the check reads next. */
async function searchStep(soren: Soren) {
  const args = { query: exampleQuery };
  const search = await callTool(soren, {
    name: "search_passages",
    args,
    schema: answerSchemas.search_passages,
  });
  const firstHit = search.ok ? search.answer.hits[0] : undefined;
  let found: Found;
  if (!search.ok) {
    found = wrong(search.wrong);
  } else if (firstHit === undefined) {
    found = wrong(`no hits for “${exampleQuery}”, so no ID to read`);
  } else {
    found = ok(
      `${plural(search.answer.total, "match", "matches")}; the first, ${firstHit.id}, is ${firstHit.where}`,
    );
  }
  return { step: `search_passages ${JSON.stringify(args)}`, found, firstHit };
}

/** Reads the Passage `id`, which must come back as that Passage. */
async function readStep(soren: Soren, id: string) {
  const args = { id };
  const read = await callTool(soren, {
    name: "read_passage",
    args,
    schema: answerSchemas.read_passage,
  });
  let found: Found;
  if (!read.ok) {
    found = wrong(read.wrong);
  } else if (read.answer.id.toLowerCase() === id.toLowerCase()) {
    found = ok(
      `${read.answer.where} (${read.answer.source}), ${plural(read.answer.text.length, "character", "characters")}`,
    );
  } else {
    found = wrong(`it answered another Passage, ${read.answer.id}`);
  }
  return { step: `read_passage ${JSON.stringify(args)}`, found };
}

async function authorsStep(soren: Soren) {
  const args = { name: exampleName };
  const authors = await callTool(soren, {
    name: "find_authors",
    args,
    schema: answerSchemas.find_authors,
  });
  return {
    step: `find_authors ${JSON.stringify(args)}`,
    found: authors.ok
      ? ok(
          `${plural(authors.answer.authors.length, "author", "authors")}: ${authors.answer.authors.map(({ key }) => key).join(", ")}`,
        )
      : wrong(authors.wrong),
  };
}

async function corpusStep(soren: Soren) {
  const corpus = await callTool(soren, {
    name: "describe_corpus",
    args: {},
    schema: answerSchemas.describe_corpus,
  });
  return {
    step: "describe_corpus {}",
    found: corpus.ok
      ? ok(
          `${plural(corpus.answer.sources.length, "source", "sources")}: ${corpus.answer.sources.map(({ key }) => key).join(", ")}`,
        )
      : wrong(corpus.wrong),
  };
}

export interface SorenCheckInput {
  /** Soren's MCP endpoint, such as `http://localhost:8000/mcp`. */
  readonly url: string;
  /** How the check reports: one line at a time. */
  readonly say: (line: string) => void;
  /** How long each step has; 10 seconds unless a test shortens it. */
  readonly timeLimitMs?: number;
}

/**
 * Checks the Soren MCP server at `url` against the contract, saying a line
 * per step (`ok` or `FAIL`), and returns the names of the steps that failed:
 * `instructions`, `tools`, or a tool's name. None means Soren and nanite
 * agree. Never rejects.
 */
export async function checkSoren({
  url,
  say,
  timeLimitMs = defaultTimeLimitMs,
}: SorenCheckInput): Promise<readonly string[]> {
  const soren: Soren = { url: new URL(url), timeLimitMs };
  const failed: string[] = [];
  const report = ({ step, found }: { step: string; found: Found }): void => {
    if (found.ok) {
      say(`ok    ${step}: ${found.saw}`);
    } else {
      failed.push(step.split(" ")[0] ?? step);
      say(`FAIL  ${step}: ${found.wrong}`);
    }
  };

  say(`Checking Soren's MCP server at ${url}`);
  const { instructions, tools } = await readListing(soren);
  report({ step: "instructions", found: instructions });
  report({ step: "tools", found: tools });

  const search = await searchStep(soren);
  report(search);
  report(
    search.firstHit === undefined
      ? {
          step: "read_passage",
          found: wrong("not called: search_passages gave no ID"),
        }
      : await readStep(soren, search.firstHit.id),
  );
  report(await authorsStep(soren));
  report(await corpusStep(soren));

  say(
    failed.length === 0
      ? "Soren matches the contract."
      : `Soren does not match the contract: ${failed.join(", ")}.`,
  );
  return failed;
}
