import type { Hono } from "hono";
import { type Authed, authedRoutes } from "../auth/authedRoutes";
import type { VerifyToken } from "../auth/verifyToken";
import type { Log } from "../log";
import { manifestFor } from "../manifest/manifest";
import { type Assistant, repliesRoutes } from "../replies/routes";
import { collectionsCache } from "../search/collections";
import { searchRoutes } from "../search/routes";
import type { Soren } from "../search/soren";
import type { Collection } from "../search/wire";

const ok = 200;

/** How long Soren has to answer, unless the dependencies say otherwise. */
const defaultSorenTimeLimitMs = 10_000;

/**
 * The longest the Manifest, or a Reply request, waits for Soren's sources
 * before it goes on with the Collections it has (none, before Soren is first
 * reached).
 */
const manifestWaitMs = 2000;

/** Resolves after `ms`. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms).unref();
  });
}

/** What the routes under `/v0` need. */
export interface V0Dependencies {
  readonly verifyToken: VerifyToken;
  readonly assistant: Assistant;
  readonly soren: Soren;
  /** How long Soren has to answer; 10 seconds unless a test shortens it. */
  readonly sorenTimeLimitMs?: number;
  /** The time now, in milliseconds; `Date.now` unless a test sets the clock. */
  readonly now?: () => number;
  readonly log: Log;
}

/** Version 0 of the authenticated API. Every route needs a valid token. */
export function v0Routes(dependencies: V0Dependencies): Hono<Authed> {
  const routes = authedRoutes(dependencies.verifyToken);
  const sorenTimeLimitMs =
    dependencies.sorenTimeLimitMs ?? defaultSorenTimeLimitMs;
  const collections = collectionsCache({
    soren: dependencies.soren,
    log: dependencies.log,
    sorenTimeLimitMs,
    now: dependencies.now ?? Date.now,
  });

  // Soren being slow or down never holds the Manifest or a Reply up for
  // long, nor fails it: they go on with the Collections there are.
  const collectionsNow = async (): Promise<readonly Collection[]> => {
    await Promise.race([
      collections.current(),
      delay(Math.min(manifestWaitMs, sorenTimeLimitMs)),
    ]);
    return collections.last() ?? [];
  };

  routes.get("/manifest", async (context) =>
    context.json(manifestFor(context.get("user"), await collectionsNow()), ok),
  );

  routes.route(
    "/",
    repliesRoutes({ ...dependencies, collections: collectionsNow }),
  );
  routes.route(
    "/",
    searchRoutes({ ...dependencies, sorenTimeLimitMs, collections }),
  );

  return routes;
}
