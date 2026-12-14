import type { Model, ModelEvent, ModelInput } from "./model";

/** The startup line's text for the fake. */
const fakeDescription =
  "a fake that echoes (set TOGETHER_API_KEY in services/assistant/.env to use Together AI)";

/** The start of every word but the first: each word keeps its trailing space. */
const wordStart = /(?<=\s)(?=\S)/u;

/** The User's words that ask the fake to search, in any case. */
const searchFor = /^search for\s+(?<query>.+)$/iu;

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

async function* reply(
  input: ModelInput,
  waits: Required<FakeModelOptions>,
  signal: AbortSignal,
): AsyncGenerator<ModelEvent, void> {
  // A tool result is in: the search is open, and there is nothing to add.
  if (input.messages.at(-1)?.role === "tool") {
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
  const query = searchFor.exec(text.trim())?.groups?.query;
  if (query === undefined) {
    if (
      yield* wordByWord("text", text.split(wordStart), waits.wordWaitMs, signal)
    ) {
      yield { type: "done" };
    }
    return;
  }
  yield { type: "text", text: `Searching for “${query}”.` };
  yield {
    type: "toolCall",
    id: "fake-search",
    name: "search",
    arguments: JSON.stringify({ query }),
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
 * “<query>”.` and calls `search` with `{ query }`; once a tool result is in,
 * it is done with no text; `think about <topic>` reasons word by word that it
 * was asked to, then says `I thought about “<topic>”.`; anything else is
 * echoed back word by word. An abort ends it quietly.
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
