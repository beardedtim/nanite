import {
  featureCallPartSchema,
  isStreamedPartKind,
  lookupPartSchema,
  type StreamedPartKind,
} from "./conversation";
import type { ChatEvent } from "./events";
import type { ReplyChunk } from "./ports";

/** The Reply a Part event belongs to. */
interface ReplyRef {
  readonly conversationId: string;
  readonly messageId: string;
}

/** A chunk that brings a Part whole, never streamed. */
type WholePartChunk = Extract<ReplyChunk, { type: "featureCall" | "lookup" }>;

/**
 * The event that adds the Part `chunk` brings, whole, at `index`; undefined
 * when it fails its Part's schema.
 */
function wholePartEvent(
  chunk: WholePartChunk,
  reply: ReplyRef,
  index: number,
): ChatEvent | undefined {
  switch (chunk.type) {
    case "featureCall": {
      const call = featureCallPartSchema.safeParse({
        kind: "featureCall",
        name: chunk.name,
        args: chunk.args,
      });
      return call.success
        ? {
            type: "featureCalled",
            ...reply,
            index,
            name: call.data.name,
            args: call.data.args,
          }
        : undefined;
    }
    case "lookup": {
      const lookup = lookupPartSchema.safeParse({
        kind: "lookup",
        label: chunk.label,
        ok: chunk.ok,
        passages: chunk.passages,
      });
      return lookup.success
        ? {
            type: "lookedUp",
            ...reply,
            index,
            label: lookup.data.label,
            ok: lookup.data.ok,
            passages: lookup.data.passages,
          }
        : undefined;
    }
    default:
      chunk satisfies never;
      return undefined;
  }
}

/**
 * Turns the Assistant's chunks into Part events, numbering the Parts. Keeps
 * events well formed: every Part started is finished, and text that arrives
 * with no Part open starts a text Part, so none is lost. A Part of an
 * unknown kind, and its deltas, are skipped. A Feature Call or a Lookup
 * closes the Part open before it and takes the next number; one that fails
 * its schema is skipped without a number.
 */
export function partEvents(reply: ReplyRef) {
  let open: number | undefined;
  let count = 0;
  /** Inside a Part of a kind this version does not know: drop its deltas. */
  let skipping = false;

  function start(kind: StreamedPartKind): ChatEvent {
    open = count;
    count += 1;
    return { type: "partStarted", ...reply, index: open, kind };
  }

  function finish(): ChatEvent[] {
    if (open === undefined) {
      return [];
    }
    const index = open;
    open = undefined;
    return [{ type: "partFinished", ...reply, index }];
  }

  function from(
    chunk: Exclude<ReplyChunk, { type: "finished" } | { type: "failed" }>,
  ): ChatEvent[] {
    switch (chunk.type) {
      case "started":
        // The start is no Part's business: `starting` reports it.
        return [];
      case "partStarted":
        // A kind this version does not know is skipped without a number,
        // so the indices stay in step with the Parts the reducer holds.
        // So are `featureCall` and `lookup`, which never stream: they come
        // whole.
        skipping = !isStreamedPartKind(chunk.kind);
        return skipping ? finish() : [...finish(), start(chunk.kind)];
      case "textDelta": {
        if (skipping) {
          return [];
        }
        const started = open === undefined ? [start("text")] : [];
        const index = open ?? count - 1;
        return [
          ...started,
          { type: "textDelta", ...reply, index, text: chunk.text },
        ];
      }
      case "partFinished":
        skipping = false;
        return finish();
      case "featureCall":
      case "lookup": {
        skipping = false;
        const closed = finish();
        const event = wholePartEvent(chunk, reply, count);
        if (event === undefined) {
          // Skipped without a number, like a Part of an unknown kind.
          return closed;
        }
        count += 1;
        return [...closed, event];
      }
      default:
        // A chunk this version does not know is skipped.
        chunk satisfies never;
        return [];
    }
  }

  return { from, finish };
}

export type { ReplyRef };
