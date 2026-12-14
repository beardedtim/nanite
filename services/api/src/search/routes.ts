import { Hono } from "hono";
import type { z } from "zod";
import type { Authed } from "../auth/authedRoutes";
import type { Log } from "../log";
import type { CollectionsCache } from "./collections";
import {
  foreignCursor,
  invalidSearch,
  passage,
  refusalFor,
  searchPage,
  sorenSearchRequest,
} from "./mapping";
import { askSoren, type Soren, type SorenAsk } from "./soren";
import {
  sorenErrorSchema,
  sorenPassageSchema,
  sorenSearchSchema,
} from "./sorenWire";
import {
  type Collection,
  isCursor,
  passageIdSchema,
  type SearchBody,
  searchBodySchema,
} from "./wire";

const ok = 200;
const badRequest = 400;
const notFound = 404;
const unprocessable = 422;
const badGateway = 502;

const unavailable = { error: "Search is unavailable." };

/** `body` read with `schema`, or a rejection naming what is wrong with it. */
function read<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new Error("Soren's answer is not in the shape nanite reads", {
      cause: parsed.error,
    });
  }
  return parsed.data;
}

/** The API's refusal for Soren's 422 `body`, or `undefined` when it is not one nanite knows. */
function refusalIn(body: unknown): string | undefined {
  const refusal = sorenErrorSchema.safeParse(body);
  return refusal.success ? refusalFor(refusal.data.error.code) : undefined;
}

function unexpected(status: number): Error {
  return new Error(`Soren answered ${status}`);
}

/** The Collections, or a rejection when Soren's sources have never been read. */
async function collectionsOf(
  cache: CollectionsCache,
): Promise<readonly Collection[]> {
  const collections = await cache.current();
  if (collections === undefined) {
    throw new Error("Soren's sources have not been read yet");
  }
  return collections;
}

/** What the search routes need. */
export interface SearchDependencies {
  readonly soren: Soren;
  readonly log: Log;
  /** How long Soren has to answer before the route gives up. */
  readonly sorenTimeLimitMs: number;
  /** The Collections, from Soren's sources. */
  readonly collections: CollectionsCache;
}

/**
 * `POST /search` and `GET /collections/:collectionId/passages/:id`: search
 * Soren's sources as Collections, and open one of their passages, on the
 * signed-in User's behalf.
 */
export function searchRoutes(dependencies: SearchDependencies): Hono<Authed> {
  const routes = new Hono<Authed>();

  /** Logs `cause`, unless the client went away and will see nothing. */
  function failed(signal: AbortSignal, cause: unknown): void {
    if (!signal.aborted) {
      dependencies.log("Search is unavailable", cause);
    }
  }

  /** Soren's answer to `ask`, cancelled when the client goes away or the time is up. */
  function ask(question: SorenAsk, client: AbortSignal) {
    const signal = AbortSignal.any([
      client,
      AbortSignal.timeout(dependencies.sorenTimeLimitMs),
    ]);
    return askSoren(dependencies.soren, question, signal);
  }

  /**
   * The status and body to answer `search` with, or a rejection when Search
   * is unavailable.
   */
  async function searched(
    search: SearchBody,
    signal: AbortSignal,
  ): Promise<{ readonly status: 200 | 400; readonly body: unknown }> {
    const request = sorenSearchRequest(
      search,
      await collectionsOf(dependencies.collections),
    );
    if (request.refused !== undefined) {
      return { status: badRequest, body: { error: request.refused } };
    }
    const answer = await ask(
      { path: "/api/search", body: request.body },
      signal,
    );
    const refusal =
      answer.status === unprocessable ? refusalIn(answer.body) : undefined;
    if (refusal !== undefined) {
      return { status: badRequest, body: { error: refusal } };
    }
    if (answer.status !== ok) {
      throw unexpected(answer.status);
    }
    return {
      status: ok,
      body: searchPage(read(sorenSearchSchema, answer.body)),
    };
  }

  routes.post("/search", async (context) => {
    const body: unknown = await context.req.json().catch(() => undefined);
    const search = searchBodySchema.safeParse(body);
    if (!search.success) {
      return context.json({ error: invalidSearch }, badRequest);
    }
    const { cursor } = search.data;
    if (cursor !== undefined && !isCursor(cursor)) {
      return context.json({ error: foreignCursor }, badRequest);
    }
    // The client's signal: when it goes away, so does the request to Soren.
    const { signal } = context.req.raw;
    try {
      const { status, body: answer } = await searched(search.data, signal);
      return context.json(answer, status);
    } catch (cause) {
      failed(signal, cause);
      return context.json(unavailable, badGateway);
    }
  });

  routes.get("/collections/:collectionId/passages/:id", async (context) => {
    // Anything but a UUID names no passage, and must not reach another path of Soren's.
    const id = passageIdSchema.safeParse(context.req.param("id"));
    if (!id.success) {
      return context.json({ passage: null }, ok);
    }
    const collectionId = context.req.param("collectionId");
    const { signal } = context.req.raw;
    try {
      const collections = await collectionsOf(dependencies.collections);
      if (!collections.some((collection) => collection.id === collectionId)) {
        return context.json({ passage: null }, ok);
      }
      const answer = await ask({ path: `/api/passages/${id.data}` }, signal);
      if (answer.status === notFound) {
        return context.json({ passage: null }, ok);
      }
      if (answer.status !== ok) {
        throw unexpected(answer.status);
      }
      return context.json(
        {
          passage: passage(read(sorenPassageSchema, answer.body), collectionId),
        },
        ok,
      );
    } catch (cause) {
      failed(signal, cause);
      return context.json(unavailable, badGateway);
    }
  });

  return routes;
}
