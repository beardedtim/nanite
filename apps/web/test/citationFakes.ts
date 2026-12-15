import { createScriptedAssistant, searchOrEchoScript } from "@nanite/adapters";
import type {
  AssistantApi,
  LookupPassage,
  ReplyChunk,
  ReplyRequest,
} from "@nanite/use-cases";

// Test support for the Citation journeys, not a test file.

const lookUpPattern = /^look up (?<query>.+)$/iu;

function text(request: ReplyRequest): string {
  const [part] = request.message.parts;
  return part?.kind === "text" ? part.text.trim() : "";
}

async function* streamed(
  chunks: readonly ReplyChunk[],
): AsyncGenerator<ReplyChunk> {
  for await (const chunk of chunks) {
    yield chunk;
  }
}

/**
 * Looks `query` up, finding Antony, Clement, Ignatius and `unlisted`, then
 * answers citing the first three by their link texts `Antony`, `Clement` and
 * `Ignatius`, a Passage no Lookup returned (link text `madeUp`), and
 * `unlisted` (link text `notListed`).
 */
function lookingUp(query: string): AsyncGenerator<ReplyChunk> {
  return streamed([
    { type: "started" },
    {
      type: "lookup",
      label: `Searched “${query}” in the library: 4 matches`,
      ok: true,
      passages: [antony, clement, ignatius, unlisted],
    },
    { type: "partStarted", kind: "text" },
    {
      type: "textDelta",
      text: [
        `[Antony](passage:${antony.id}) gave it all away,`,
        `and [Clement](passage:${clement.id.toUpperCase()}) praised love;`,
        `as [Ignatius](passage:${ignatius.id}) did;`,
        `see also [${madeUp}](passage:${notLookedUp})`,
        `and [${notListed}](passage:${unlisted.id}).`,
      ].join(" "),
    },
    { type: "partFinished" },
    { type: "finished" },
  ]);
}

/** The ID of a Passage no Lookup returned. */
const notLookedUp = "0b6e4c2a-8f1d-4c3e-9a57-2d8f3e1b6c40";

/** A Passage of the in-memory corpus, as a Lookup returns it. */
export const antony: LookupPassage = {
  collectionId: "desert",
  id: "antony-sells-everything",
  where: "Life of Antony › Chapter 2",
};

/** Its title, which names the open Passage's region. */
export const antonyTitle = "Antony gives away his inheritance";

/** Another Passage of the in-memory corpus, as a Lookup returns it. */
export const clement: LookupPassage = {
  collectionId: "fathers",
  id: "clement-rome-love-unites",
  where: "First Epistle to the Corinthians › Chapter 49",
};

export const clementTitle = "Love unites us to God";

/**
 * A Passage of the in-memory corpus with a place as long as the real
 * Soren's, cited by the link text `Ignatius`.
 */
export const ignatius: LookupPassage = {
  collectionId: "fathers",
  id: "ignatius-wheat-of-god",
  where:
    "Commentary on the Whole Bible Volume V (Matthew to John) › John › Chapter I",
};

export const ignatiusTitle = "The wheat of God";

/** A Passage a Lookup returned from a Collection the Manifest does not list. */
export const unlisted: LookupPassage = {
  collectionId: "not-in-the-manifest",
  id: "4d61930e-18b5-5c19-9f8a-53f8d837810b",
  where: "John 3:16 (CEB)",
};

/** The link text of the Citation of `unlisted`, which cannot open. */
export const notListed = "a verse from elsewhere";

/** What the Transcript's Lookups group says, closed, of one Lookup. */
export const lookedInTheLibrary = "Looked in the library · 1 step";

/** A Citation no Lookup returned: the Assistant made it up. */
export const madeUp = "a made-up passage";

/**
 * An Assistant that looks up `look up <query>` in the library (see
 * `lookingUp`), and otherwise answers as `searchOrEchoScript` does: `search
 * for <query>` launches Search.
 */
export function citingAssistant(): AssistantApi {
  const otherwise = createScriptedAssistant(searchOrEchoScript);
  return {
    reply: (request, signal) => {
      const query = lookUpPattern.exec(text(request))?.groups?.query;
      return query === undefined
        ? otherwise.reply(request, signal)
        : lookingUp(query);
    },
  };
}
