import { z } from "zod";
import { searchAnswerSchema } from "../library/sorenWire";
import type { Model, ModelEvent, ModelInput, ModelMessage } from "./model";

/** The startup line's text for the fake. */
const fakeDescription =
  "a fake that echoes (set TOGETHER_API_KEY in services/assistant/.env to use Together AI)";

/** The start of every word but the first: each word keeps its trailing space. */
const wordStart = /(?<=\s)(?=\S)/u;

/** The User's words that ask the fake to search, in any case. */
const searchFor = /^search for\s+(?<query>.+)$/iu;

/** A search's words that may name a Collection: `<query> in <collection ID>`. */
const inCollection = /^(?<query>.+?)\s+in\s+(?<collection>\S+)$/iu;

/** Where `open_search`'s parameters list the Collection IDs it takes. */
const offeredIdsSchema = z.object({
  properties: z.object({
    collections: z.object({
      items: z.object({
        properties: z.object({
          collection: z.object({ enum: z.array(z.string()) }),
        }),
      }),
    }),
  }),
});

/** The User's words that ask the fake to look in the library, in any case. */
const lookUp = /^look up\s+(?<query>.+)$/iu;

/** The library tool the fake searches with. */
const searchPassages = "search_passages";

const noLibrary = "I cannot look that up: the library cannot be reached now.";

/** The User's words that ask the fake to think first, in any case. */
const thinkAbout = /^think about\s+(?<topic>.+)$/iu;

const defaultStartWaitMs = 300;
const defaultWordWaitMs = 40;

/** Resolves true after `ms`, or false at once when `signal` aborts. Leaves no timer or listener behind. */
function pause(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }
  if (ms === 0) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const aborted = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", aborted);
      resolve(true);
    }, ms);
    signal.addEventListener("abort", aborted, { once: true });
  });
}

function latestUserText(input: ModelInput): string {
  return (
    input.messages.findLast((message) => message.role === "user")?.text ?? ""
  );
}

/**
 * Streams `words` one by one as events of `type`, `wordWaitMs` apart.
 * Returns false when `signal` aborted before the last word.
 */
async function* wordByWord(
  type: "text" | "reasoning",
  words: readonly string[],
  wordWaitMs: number,
  signal: AbortSignal,
): AsyncGenerator<ModelEvent, boolean> {
  const [word, ...rest] = words;
  if (word === undefined) {
    return true;
  }
  yield { type, text: word };
  if (rest.length === 0) {
    return true;
  }
  return (
    (await pause(wordWaitMs, signal)) &&
    (yield* wordByWord(type, rest, wordWaitMs, signal))
  );
}

/** Reasons about `topic` word by word, then says it did. */
async function* think(
  topic: string,
  wordWaitMs: number,
  signal: AbortSignal,
): AsyncGenerator<ModelEvent, void> {
  const thought = `The User asked me to think about “${topic}”, so I will say that I did.`;
  if (
    (yield* wordByWord(
      "reasoning",
      thought.split(wordStart),
      wordWaitMs,
      signal,
    )) &&
    (yield* wordByWord(
      "text",
      `I thought about “${topic}”.`.split(wordStart),
      wordWaitMs,
      signal,
    ))
  ) {
    yield { type: "done" };
  }
}

/** The Collection IDs this Reply's `open_search` takes; none when it takes only a query. */
function offeredCollections(input: ModelInput): readonly string[] {
  const tool = input.tools.find(({ name }) => name === "open_search");
  const offered = offeredIdsSchema.safeParse(tool?.parameters);
  return offered.success
    ? offered.data.properties.collections.items.properties.collection.enum
    : [];
}

/**
 * The query and Collection a search asks for: `<query> in <collection>` names
 * a Collection only when it is one `open_search` takes; otherwise the whole
 * text is the query (`faith in Christ`).
 */
function searchOf(
  asked: string,
  input: ModelInput,
): { readonly query: string; readonly collection?: string } {
  const named = inCollection.exec(asked)?.groups;
  return named?.query !== undefined &&
    named.collection !== undefined &&
    offeredCollections(input).includes(named.collection)
    ? { query: named.query, collection: named.collection }
    : { query: asked };
}

/** What the fake says once its `search_passages` call answered: the first hit, cited. */
function foundIn(query: string, result: string): string {
  let answer: unknown;
  try {
    answer = JSON.parse(result);
  } catch {
    return `I could not look up “${query}”. ${result}`;
  }
  const searched = searchAnswerSchema.safeParse(answer);
  if (!searched.success) {
    return `I could not look up “${query}”. ${result}`;
  }
  const [hit] = searched.data.hits;
  return hit === undefined
    ? `The library has nothing on “${query}”.`
    : `The library has this: [${hit.where}](passage:${hit.id}).`;
}

/** Whether `result` answers a `search_passages` call the fake made in this Reply. */
function answersSearch(
  input: ModelInput,
  result: Extract<ModelMessage, { role: "tool" }>,
): boolean {
  return input.messages.some(
    (message) =>
      message.role === "assistant" &&
      message.toolCalls.some(
        (call) => call.id === result.toolCallId && call.name === searchPassages,
      ),
  );
}

/** Looks `query` up with `search_passages`, or says the library cannot be reached when it is not offered. */
function* lookingUp(
  query: string,
  input: ModelInput,
): Generator<ModelEvent, void> {
  if (!input.tools.some(({ name }) => name === searchPassages)) {
    yield { type: "text", text: noLibrary };
    yield { type: "done" };
    return;
  }
  yield { type: "text", text: `Looking up “${query}”.` };
  yield {
    type: "toolCall",
    id: "fake-look-up",
    name: searchPassages,
    arguments: JSON.stringify({ query }),
  };
  yield { type: "done" };
}

async function* reply(
  input: ModelInput,
  waits: Required<FakeModelOptions>,
  signal: AbortSignal,
): AsyncGenerator<ModelEvent, void> {
  const last = input.messages.at(-1);
  if (last?.role === "tool") {
    // A search of the library answered: cite what it found. Any other tool
    // result (Search is open) needs nothing added.
    const query = lookUp.exec(latestUserText(input).trim())?.groups?.query;
    if (query !== undefined && answersSearch(input, last)) {
      yield { type: "text", text: foundIn(query, last.text) };
    }
    yield { type: "done" };
    return;
  }
  if (!(await pause(waits.startWaitMs, signal))) {
    return;
  }
  const text = latestUserText(input);
  const topic = thinkAbout.exec(text.trim())?.groups?.topic;
  if (topic !== undefined) {
    yield* think(topic, waits.wordWaitMs, signal);
    return;
  }
  const lookingFor = lookUp.exec(text.trim())?.groups?.query;
  if (lookingFor !== undefined) {
    yield* lookingUp(lookingFor, input);
    return;
  }
  const asked = searchFor.exec(text.trim())?.groups?.query;
  if (asked === undefined) {
    if (
      yield* wordByWord("text", text.split(wordStart), waits.wordWaitMs, signal)
    ) {
      yield { type: "done" };
    }
    return;
  }
  const { query, collection } = searchOf(asked, input);
  yield { type: "text", text: `Searching for “${query}”.` };
  yield {
    type: "toolCall",
    id: "fake-search",
    name: "open_search",
    arguments: JSON.stringify(
      collection === undefined
        ? { query }
        : { query, collections: [{ collection }] },
    ),
  };
  yield { type: "done" };
}

export interface FakeModelOptions {
  /** The pause before the first text, so the app shows the Reply waiting. Default 300. */
  readonly startWaitMs?: number;
  /** The pause between echoed words. Default 40. */
  readonly wordWaitMs?: number;
}

/**
 * A Model that needs no network, the default with no key. On the User's
 * latest text: `search for <query>` (any case, trimmed) says `Searching for
 * “<query>”.` and calls `open_search` with `{ query }`, and `search for
 * <query> in <collection>`, when `<collection>` is an ID `open_search` takes
 * in this Reply, calls it with that Collection too, as
 * `{ query, collections: [{ collection }] }`; once a tool result is in,
 * it is done with no text; `think about <topic>` reasons word by word that it
 * was asked to, then says `I thought about “<topic>”.`; `look up <query>`,
 * when the library's `search_passages` is offered, says `Looking up
 * “<query>”.` and calls it with `{ query }`, then cites the first hit as
 * `The library has this: [<where>](passage:<id>).` (or says the library has
 * nothing, or that the search failed); without it, it says the library cannot
 * be reached. Anything else is echoed back word by word. An abort ends it
 * quietly.
 */
export function createFakeModel(options: FakeModelOptions = {}): Model {
  const waits = {
    startWaitMs: options.startWaitMs ?? defaultStartWaitMs,
    wordWaitMs: options.wordWaitMs ?? defaultWordWaitMs,
  };
  return {
    describe: fakeDescription,
    complete: (input, signal) => reply(input, waits, signal),
  };
}
