import { Hono } from "hono";
import type { Pool } from "pg";
import type { Library } from "./library/library";
import type { Log } from "./loop";
import type { Model } from "./model/model";
import { repliesRoutes } from "./replies/routes";

const notFound = 404;
const failed = 500;

export type { Log } from "./loop";

export interface AssistantDependencies {
  /** The database the service stores Conversations in. */
  readonly pool: Pool;
  /** What produces each Reply's text and tool calls. */
  readonly model: Model;
  /**
   * Soren's library (`sorenLibrary(...)`), whose tools the Model is offered.
   * Left out, the Assistant has no library tools.
   */
  readonly library?: Library | undefined;
  readonly log: Log;
}

/**
 * The Assistant service as a Hono app: `POST /v0/replies`. The only state it
 * holds between requests is the library's cache of Soren's tools; each
 * Conversation's history is in the database.
 */
export function createAssistant(dependencies: AssistantDependencies): Hono {
  const app = new Hono();
  app.notFound((context) =>
    context.json({ error: "No such route." }, notFound),
  );
  app.onError((cause, context) => {
    dependencies.log("Request failed", cause);
    return context.json({ error: "Something went wrong." }, failed);
  });
  app.route("/v0/replies", repliesRoutes(dependencies));
  return app;
}
