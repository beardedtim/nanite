import { Hono } from "hono";
import type { Authed } from "../auth/authedRoutes";
import type { Log } from "../log";
import type { Collection } from "../search/wire";
import { type Envelope, replyRequestSchema } from "./wire";

const badRequest = 400;
const badGateway = 502;

const invalidRequest = { error: "This is not a valid Reply request." };
const unavailable = { error: "The Assistant is unavailable." };

// The origin is a placeholder: `Assistant` decides where the request goes.
const assistantReplies = "http://assistant/v0/replies";

/** The request the Assistant service gets for `envelope`, cancelled with `signal`. */
function toAssistant(envelope: Envelope, signal: AbortSignal): Request {
  return new Request(assistantReplies, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(envelope),
    signal,
  });
}

/** Its status, content type and body, unchanged and unbuffered. */
function passedThrough(response: Response): Response {
  const headers = new Headers();
  const contentType = response.headers.get("content-type");
  if (contentType !== null) {
    headers.set("content-type", contentType);
  }
  return new Response(response.body, { status: response.status, headers });
}

/**
 * Reaches the Assistant service: sends it `request` and resolves with its
 * response. Only the request's path counts; this decides where it goes.
 */
export type Assistant = (request: Request) => Promise<Response>;

/** What the replies route needs. */
export interface RepliesDependencies {
  readonly assistant: Assistant;
  /**
   * The Collections Search can open, as the Manifest lists them, from the
   * same cache. Waits on Soren no longer than the Manifest does.
   */
  readonly collections: () => Promise<readonly Collection[]>;
  readonly log: Log;
}

/**
 * `POST /conversations/:conversationId/replies`: asks the Assistant service
 * for a Reply on the signed-in User's behalf, with the Collections Search can
 * open, and streams its answer back.
 */
export function repliesRoutes(dependencies: RepliesDependencies): Hono<Authed> {
  const routes = new Hono<Authed>();

  routes.post("/conversations/:conversationId/replies", async (context) => {
    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return context.json(invalidRequest, badRequest);
    }
    const request = replyRequestSchema.safeParse(body);
    if (!request.success) {
      return context.json(invalidRequest, badRequest);
    }
    // Set last, so nothing in the body can stand in for them.
    const envelope: Envelope = {
      ...request.data,
      userId: context.get("user").id,
      conversationId: context.req.param("conversationId"),
      collections: await dependencies.collections(),
    };
    // The client's signal: when it goes away, so does the request upstream.
    const { signal } = context.req.raw;
    try {
      return passedThrough(
        await dependencies.assistant(toAssistant(envelope, signal)),
      );
    } catch (cause) {
      // A client that went away gets nothing, so there is nothing to report.
      if (!signal.aborted) {
        dependencies.log("The Assistant could not be reached", cause);
      }
      return context.json(unavailable, badGateway);
    }
  });

  return routes;
}
