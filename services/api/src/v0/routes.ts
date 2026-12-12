import type { Hono } from "hono";
import { type Authed, authedRoutes } from "../auth/authedRoutes";
import type { VerifyToken } from "../auth/verifyToken";
import { manifestFor } from "../manifest/manifest";

const ok = 200;

/** Version 0 of the authenticated API. Every route needs a valid token. */
export function v0Routes(verifyToken: VerifyToken): Hono<Authed> {
  const routes = authedRoutes(verifyToken);

  routes.get("/manifest", (context) =>
    context.json(manifestFor(context.get("user")), ok),
  );

  return routes;
}
