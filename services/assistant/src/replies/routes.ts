import { Hono } from "hono";
import type { Pool } from "pg";
import type { Library } from "../library/library";
import type { StoredMessage } from "../history";
import { type Log, replyLoop } from "../loop";
import type { Model } from "../model/model";
import { systemPrompt } from "../systemPrompt";
import { replyTools } from "../tools";
import { acceptReply, finishReply } from "./store";
import {
  type Envelope,
  envelopeSchema,
  type Outcome,
  type Part,
  type ReplyChunk,
  type StreamedPartKind,
} from "./wire";

const ok = 200;
const noContent = 204;
const badRequest = 400;
const notFound = 404;
const conflict = 409;
const unsupportedMediaType = 415;

const notJson = { error: "Send the Reply request as JSON." };
const notValid = { error: "This is not a valid Reply request." };
const noSuchConversation = { error: "No such Conversation." };
const alreadySent = { error: "This Message was already sent." };

/** What the User sees for a failed Reply: `sendMessage`'s `replyFailedMessage`. */
const replyFailedMessage =
  "The Assistant ran into a problem and could not finish its reply.";
const brokeOff = "The Assistant broke off.";

/** Anything but `application/json` (any case, with or without parameters) is refused. */
function isJson(contentType: string | undefined): boolean {
  const mediaType = contentType?.split(";")[0]?.trim().toLowerCase();
  return mediaType === "application/json";
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** A Reply's Parts and outcome, built up from the chunks it sends. */
class Transcript {
  readonly parts: Part[] = [];
  outcome: Outcome | undefined;
  #open: { kind: StreamedPartKind; text: string } | undefined;

  add(chunk: ReplyChunk): void {
    if (chunk.type === "partStarted") {
      this.#open = { kind: chunk.kind, text: "" };
      this.parts.push(this.#open);
    } else if (chunk.type === "textDelta" && this.#open !== undefined) {
      this.#open.text += chunk.text;
    } else if (chunk.type === "partFinished") {
      this.#open = undefined;
    } else if (chunk.type === "featureCall") {
      this.#open = undefined;
      this.parts.push({
        kind: "featureCall",
        name: chunk.name,
        args: chunk.args,
      });
    } else if (chunk.type === "lookup") {
      this.#open = undefined;
      this.parts.push({
        kind: "lookup",
        label: chunk.label,
        ok: chunk.ok,
        passages: [...chunk.passages],
      });
    } else if (chunk.type === "finished") {
      this.outcome = { state: "finished" };
    } else if (chunk.type === "failed") {
      this.outcome = { state: "failed", error: replyFailedMessage };
    }
  }
}

interface ReplyRun {
  readonly pool: Pool;
  readonly model: Model;
  readonly library: Library | undefined;
  readonly log: Log;
  readonly envelope: Envelope;
  readonly history: readonly StoredMessage[];
  readonly signal: AbortSignal;
  readonly send: (chunk: ReplyChunk) => void;
}

/**
 * Streams the Reply and then stores how it ended: `stopped` when `signal`
 * aborted, keeping what was produced. It runs to the end even when nobody
 * reads, so a Stopped Reply is stored too.
 */
async function runReply({
  pool,
  model,
  library,
  log,
  envelope,
  history,
  signal,
  send,
}: ReplyRun): Promise<void> {
  const transcript = new Transcript();
  send({ type: "started" });
  try {
    // Never rejects, and waits for Soren briefly at most: a library that
    // cannot be read now is one the Reply goes on without.
    const libraryNow = await library?.now(signal);
    const { collections } = envelope;
    // Stopped while it waited: the Model is never called.
    const chunks = signal.aborted
      ? []
      : replyLoop({
          model,
          systemPrompt: systemPrompt({ collections, library: libraryNow }),
          tools: replyTools({ collections, library: libraryNow }),
          history,
          replyId: envelope.replyId,
          signal,
          log,
        });
    for await (const chunk of chunks) {
      if (signal.aborted) {
        break;
      }
      transcript.add(chunk);
      send(chunk);
    }
  } catch (cause) {
    log("The Reply failed", cause);
    if (!signal.aborted) {
      const chunk: ReplyChunk = {
        type: "failed",
        error: { kind: "unavailable", detail: brokeOff },
      };
      transcript.add(chunk);
      send(chunk);
    }
  }
  const outcome: Outcome = signal.aborted
    ? { state: "stopped" }
    : (transcript.outcome ?? { state: "failed", error: replyFailedMessage });
  await finishReply(pool, envelope.replyId, transcript.parts, outcome);
}

function ndjson(
  dependencies: Omit<ReplyRun, "send" | "signal">,
  requestSignal: AbortSignal,
): Response {
  const encoder = new TextEncoder();
  // Aborted when the client goes away: the request aborts, or the body is
  // cancelled.
  const stop = new AbortController();
  const onAbort = (): void => {
    stop.abort();
  };
  if (requestSignal.aborted) {
    stop.abort();
  }
  requestSignal.addEventListener("abort", onAbort, { once: true });
  let open = true;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: ReplyChunk): void => {
        if (open) {
          controller.enqueue(encoder.encode(`${JSON.stringify(chunk)}\n`));
        }
      };
      runReply({ ...dependencies, signal: stop.signal, send })
        .catch((cause: unknown) => {
          dependencies.log("Storing the Reply failed", cause);
        })
        .finally(() => {
          requestSignal.removeEventListener("abort", onAbort);
          if (open) {
            open = false;
            controller.close();
          }
        });
    },
    cancel() {
      open = false;
      stop.abort();
    },
  });
  return new Response(body, {
    status: ok,
    headers: { "content-type": "application/x-ndjson" },
  });
}

export interface RepliesDependencies {
  readonly pool: Pool;
  readonly model: Model;
  /** Soren's library; undefined when the service has none. */
  readonly library?: Library | undefined;
  readonly log: Log;
}

/** `POST /`: one Reply request in, the Reply's chunks out as NDJSON. */
export function repliesRoutes({
  pool,
  model,
  library,
  log,
}: RepliesDependencies): Hono {
  const routes = new Hono();

  routes.post("/", async (context) => {
    // Only JSON, which a web page cannot post cross-site without a preflight.
    if (!isJson(context.req.header("content-type"))) {
      return context.json(notJson, unsupportedMediaType);
    }
    const envelope = envelopeSchema.safeParse(await readJson(context.req.raw));
    if (!envelope.success) {
      return context.json(notValid, badRequest);
    }
    const { signal } = context.req.raw;
    const accepted = await acceptReply(pool, envelope.data, signal);
    switch (accepted.kind) {
      case "aborted":
        // The client has gone, so nobody reads this.
        return context.body(null, noContent);
      case "notFound":
        return context.json(noSuchConversation, notFound);
      case "alreadySent":
        return context.json(alreadySent, conflict);
      case "accepted":
        return ndjson(
          {
            pool,
            model,
            library,
            log,
            envelope: envelope.data,
            history: accepted.history,
          },
          signal,
        );
      default:
        return accepted satisfies never;
    }
  });

  return routes;
}
