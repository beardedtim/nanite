import { Hono } from "hono";
import type { User, VerifyToken } from "./verifyToken";

const unauthorized = 401;

// The scheme is case-insensitive, and one or more spaces may follow it
// (RFC 9110, section 11.1).
const bearer = /^Bearer +(?<token>\S+)$/iu;

/** What an authenticated route can read from its context. */
export interface Authed {
  // biome-ignore lint/style/useNamingConvention: Hono's name for a context's variables.
  Variables: { user: User };
}

/**
 * A router whose every route, and every unknown path under it, needs a valid
 * token. Its routes read the signed-in user with `context.get("user")`.
 */
export function authedRoutes(verifyToken: VerifyToken): Hono<Authed> {
  const routes = new Hono<Authed>();
  routes.use("*", async (context, next) => {
    const token = bearer.exec(context.req.header("Authorization") ?? "")?.groups
      ?.token;
    const user = token === undefined ? undefined : await verifyToken(token);
    if (user === undefined) {
      return context.json({ error: "Sign in to use the API." }, unauthorized);
    }
    context.set("user", user);
    await next();
  });
  return routes;
}
