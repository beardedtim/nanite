import { Hono } from "hono";
import type { z } from "zod";
import type { Authed } from "../auth/authedRoutes";
import type { Log } from "../log";
import { passage, searchPage, sorenSearchPath } from "./mapping";
import type { Soren } from "./soren";
import { sorenPassageSchema, sorenSearchSchema } from "./sorenWire";
import { passageIdSchema, searchQuerySchema } from "./wire";

const ok = 200;
const badRequest = 400;
const notFound = 404;
const unprocessable = 422;
const badGateway = 502;

/** How long Soren has to answer, unless the dependencies say otherwise. */
const defaultSorenTimeLimitMs = 10_000;

const invalidSearch = { error: "This is not a valid search." };
const unavailable = { error: "Search is unavailable." };

// The origin is a placeholder: `Soren` decides where the request goes.
const sorenOrigin = "http://soren";

/** What Soren answered: its status, and its JSON body when the status is 2xx. */
interface Answer {
  readonly status: number;
  readonly body: unknown;
}

/** A promise that rejects with the signal's reason once it aborts. */
function abortedBy(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

/** Soren's answer to `GET {path}`, or a rejection when it fails or takes too long. */
async function ask(
  dependencies: SearchDependencies,
  path: string,
  client: AbortSignal,
): Promise<Answer> {
  // Cancelled when the client goes away or the time is up, whichever is first.
  const signal = AbortSignal.any([
    client,
    AbortSignal.timeout(
      dependencies.sorenTimeLimitMs ?? defaultSorenTimeLimitMs,
    ),
  ]);
  const answered = (async () => {
    const response = await dependencies.soren(
      new Request(`${sorenOrigin}${path}`, { signal }),
    );
    if (!response.ok) {
      await response.body?.cancel();
      return { status: response.status, body: undefined };
    }
    return { status: response.status, body: await response.json() };
  })();
  // A Soren that ignores the signal still loses the race.
  return await Promise.race([answered, abortedBy(signal)]);
}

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

function unexpected(status: number): Error {
  return new Error(`Soren answered ${status}`);
}

/** What the search routes need. */
export interface SearchDependencies {
  readonly soren: Soren;
  readonly log: Log;
  /** How long Soren has to answer before the route gives up; 10 seconds by default. */
  readonly sorenTimeLimitMs?: number;
}

/**
 * `GET /search` and `GET /passages/:id`: search Soren, and open one of its
 * passages, on the signed-in User's behalf.
 */
export function searchRoutes(dependencies: SearchDependencies): Hono<Authed> {
  const routes = new Hono<Authed>();

  /** Logs `cause`, unless the client went away and will see nothing. */
  function failed(signal: AbortSignal, cause: unknown): void {
    if (!signal.aborted) {
      dependencies.log("Search is unavailable", cause);
    }
  }

  routes.get("/search", async (context) => {
    const query = searchQuerySchema.safeParse(context.req.query());
    if (!query.success) {
      return context.json(invalidSearch, badRequest);
    }
    // The client's signal: when it goes away, so does the request to Soren.
    const { signal } = context.req.raw;
    try {
      const answer = await ask(
        dependencies,
        sorenSearchPath(query.data),
        signal,
      );
      if (answer.status === unprocessable) {
        return context.json(invalidSearch, badRequest);
      }
      if (answer.status !== ok) {
        throw unexpected(answer.status);
      }
      return context.json(searchPage(read(sorenSearchSchema, answer.body)), ok);
    } catch (cause) {
      failed(signal, cause);
      return context.json(unavailable, badGateway);
    }
  });

  routes.get("/passages/:id", async (context) => {
    // Anything but digits names no passage, and must not reach another path of Soren's.
    const id = passageIdSchema.safeParse(context.req.param("id"));
    if (!id.success) {
      return context.json({ passage: null }, ok);
    }
    const { signal } = context.req.raw;
    try {
      const answer = await ask(
        dependencies,
        `/api/passages/${id.data}`,
        signal,
      );
      if (answer.status === notFound) {
        return context.json({ passage: null }, ok);
      }
      if (answer.status !== ok) {
        throw unexpected(answer.status);
      }
      return context.json(
        { passage: passage(read(sorenPassageSchema, answer.body)) },
        ok,
      );
    } catch (cause) {
      failed(signal, cause);
      return context.json(unavailable, badGateway);
    }
  });

  return routes;
}
