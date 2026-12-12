import type { Hono } from "hono";
import { type Authed, authedRoutes } from "../auth/authedRoutes";
import type { VerifyToken } from "../auth/verifyToken";

const ok = 200;

/** Version 0 of the authenticated API. Every route needs a valid token. */
export function v0Routes(verifyToken: VerifyToken): Hono<Authed> {
  const routes = authedRoutes(verifyToken);

  // A mock that proves the router authenticates and stores the user. It goes
  // when the first real route moves under /v0.
  routes.get("/hello", (context) =>
    context.json(
      { message: "Hello, world!", userId: context.get("user").id },
      ok,
    ),
  );

  return routes;
}
