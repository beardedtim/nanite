import type { Hono } from "hono";
import { type Authed, authedRoutes } from "../auth/authedRoutes";
import type { VerifyToken } from "../auth/verifyToken";
import type { Log } from "../log";
import { manifestFor } from "../manifest/manifest";
import { type Assistant, repliesRoutes } from "../replies/routes";
import { searchRoutes } from "../search/routes";
import type { Soren } from "../search/soren";

const ok = 200;

/** What the routes under `/v0` need. */
export interface V0Dependencies {
  readonly verifyToken: VerifyToken;
  readonly assistant: Assistant;
  readonly soren: Soren;
  /** How long Soren has to answer; 10 seconds unless a test shortens it. */
  readonly sorenTimeLimitMs?: number;
  readonly log: Log;
}

/** Version 0 of the authenticated API. Every route needs a valid token. */
export function v0Routes(dependencies: V0Dependencies): Hono<Authed> {
  const routes = authedRoutes(dependencies.verifyToken);

  routes.get("/manifest", (context) =>
    context.json(manifestFor(context.get("user")), ok),
  );

  routes.route("/", repliesRoutes(dependencies));
  routes.route("/", searchRoutes(dependencies));

  return routes;
}
