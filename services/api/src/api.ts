import { httpInstrumentationMiddleware } from "@hono/otel";
import { type Context, Hono } from "hono";
import { routePath } from "hono/route";
import type { Pool } from "pg";
import type { VerifyToken } from "./auth/verifyToken";
import { notesRoutes } from "./notes/routes";
import { v0Routes } from "./v0/routes";

const notFound = 404;
const failed = 500;

// The pattern of the route that handled the request (`/notes/:id`), or `/*`
// when none matched. `@hono/otel` reads the route after `next()`, when Hono 5
// has restored `routeIndex` to the middleware's own, so its default names
// every span `GET /*`; `-1` is the last matched route, the handler's.
function route(context: Context): string {
  return routePath(context, -1);
}

function spanName(context: Context): string {
  return `${context.req.method} ${route(context)}`;
}

/** Where the API reports a failure the client only sees as a 500. */
export type Log = (message: string, cause: unknown) => void;

export interface ApiDependencies {
  /** The database every request reads and writes. */
  readonly pool: Pool;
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
  // A span and a duration metric per request, named by route. Without a
  // started SDK (in-process tests), OpenTelemetry's no-op tracer is used.
  app.use(
    httpInstrumentationMiddleware({
      spanNameFactory: spanName,
      getRoute: route,
    }),
  );
  app.route("/notes", notesRoutes(dependencies.pool));
  app.route("/v0", v0Routes(dependencies.verifyToken));
  return app;
}
