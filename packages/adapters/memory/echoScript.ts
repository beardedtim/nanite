// The scripts the web app's tests play on the scripted Assistant: an echo of
// the User's Message, and a Search launched by `search for <query>`.
import type { ReplyRequest } from "@nanite/use-cases";
import type { Script, ScriptStep } from "./scriptedAssistant";

/** The start of every word but the first: each word keeps its trailing space. */
const wordStart = /(?<=\s)(?=\S)/u;

/** The User's words that ask `searchOrEchoScript` to search, in any case. */
const searchForPattern = /^search for\s+(?<query>.+)$/iu;

/** The text of the User's new Message, its text Parts a paragraph apart. */
function messageText(request: ReplyRequest): string {
  return request.message.parts
    .flatMap((part) => (part.kind === "text" ? [part.text] : []))
    .join("\n\n");
}

/** The pause between words in `echoScript`. */
export const echoWaitMs = 40;

/**
 * The pause before `echoScript` starts its Reply, so the app shows the Reply
 * waiting. Shorter than the Composer's guard against an early Stop.
 */
export const echoStartWaitMs = 300;

/**
 * Echoes the User's new Message back word by word: waits `startWaitMs`,
 * starts the Reply, then says each word, waiting `waitMs` between words. Each
 * word keeps the whitespace after it, so the echo is exact.
 */
export function echoScriptWith(waitMs: number, startWaitMs: number): Script {
  return (request) => [
    { wait: startWaitMs },
    { start: true },
    ...messageText(request)
      .split(wordStart)
      .flatMap((word, index): ScriptStep[] =>
        index === 0 ? [{ say: word }] : [{ wait: waitMs }, { say: word }],
      ),
  ];
}

/**
 * Echoes the User's new Message back word by word, `echoWaitMs` apart, after
 * waiting `echoStartWaitMs` to start.
 */
export const echoScript: Script = echoScriptWith(echoWaitMs, echoStartWaitMs);

/**
 * Launches Search when the User's new Message, trimmed, is `search for
 * <query>` in any case: waits `echoStartWaitMs`, says `Searching for
 * “<query>”.` and calls `search:start` with `{ query }`. Any other Message is
 * echoed, as `echoScript` does.
 */
export const searchOrEchoScript: Script = (request) => {
  const query = searchForPattern.exec(messageText(request).trim())?.groups
    ?.query;
  if (query === undefined) {
    return echoScript(request);
  }
  return [
    { wait: echoStartWaitMs },
    { say: `Searching for “${query}”.` },
    // Adapters import only types from use-cases, so the name is written here.
    { call: { name: "search:start", args: { query } } },
  ];
};
