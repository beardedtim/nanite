import { Hono } from "hono";
import type { Sql } from "postgres";
import type { VerifyToken } from "./auth/verifyToken";
import { notesRoutes } from "./notes/routes";
import { v0Routes } from "./v0/routes";

const notFound = 404;
const failed = 500;

/** Where the API reports a failure the client only sees as a 500. */
export type Log = (message: string, cause: unknown) => void;

export interface ApiDependencies {
  /** The database every request reads and writes. */
  readonly sql: Sql;
  readonly log: Log;
  /** Checks the access token of every request under `/v0`. */
  readonly verifyToken: VerifyToken;
}

/**
 * The API as a Hono app. It holds no state of its own between requests, so
 * any number of instances can serve the same database.
 */
export function createApi(dependencies: ApiDependencies): Hono {
  const app = new Hono();
  app.notFound((context) =>
    context.json({ error: "No such route." }, notFound),
  );
  app.onError((cause, context) => {
    dependencies.log("Request failed", cause);
    return context.json({ error: "Something went wrong." }, failed);
  });
  app.route("/notes", notesRoutes(dependencies.sql));
  app.route("/v0", v0Routes(dependencies.verifyToken));
  return app;
}
