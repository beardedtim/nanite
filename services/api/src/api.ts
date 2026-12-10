import { Hono } from "hono";
import type { Sql } from "postgres";
import { notesRoutes } from "./notes/routes";

const notFound = 404;
const failed = 500;

/** Where the API reports a failure the client only sees as a 500. */
export type Log = (message: string, cause: unknown) => void;

export interface ApiDependencies {
  /** The database every request reads and writes. */
  readonly sql: Sql;
  readonly log: Log;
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
  return app;
}
