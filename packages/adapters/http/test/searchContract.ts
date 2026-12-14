import {
  type ApiDependencies,
  createApi,
  type Log,
  type VerifyToken,
} from "@nanite/service-api";
import type { AccessTokenSource } from "../../shared/accessToken";
import { createHttpSearchApi } from "../httpSearchApi";
import {
  assistantNeverCalled,
  failingOnLog,
  offered,
  recording,
} from "./contract";
import { freshDatabase } from "./database";
import {
  json,
  sorenHit,
  sorenPassage,
  sorenSearch,
  sorenSources,
} from "./sorenAnswers";

// What `httpSearchApi.contract.test.ts` runs the Search adapter on: the API,
// in-process, with a stand-in Soren that answers in Soren's own shape
// (Soren's `src/soren/api/sources.py`), only the fields the API reads. Soren
// cannot run in-process, so the API's `soren` is faked.

type Soren = ApiDependencies["soren"];
type Answer = Response | Promise<Response>;

const notFound = 404;

const aliceToken = "alice-access-token";

const acceptTheKnownToken: VerifyToken = (token) =>
  Promise.resolve(
    token === aliceToken ? { id: "user-1", name: "alice" } : undefined,
  );

/** The passage route's path, and the ID in it. */
const passagePath = /^\/api\/passages\/(?<id>[^/]+)$/u;

/** A request's method, path (with its query) and JSON body. */
interface Asked {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

async function askedOf(request: Request): Promise<Asked> {
  const { pathname, search } = new URL(request.url);
  const text = await request.text();
  return {
    method: request.method,
    path: `${pathname}${search}`,
    body: text === "" ? undefined : JSON.parse(text),
  };
}

/** The one token the API accepts here. */
export const knownToken = aliceToken;

export function tokenSource(token: string | undefined): AccessTokenSource {
  return () => Promise.resolve(token);
}

/** A `log` that does nothing, for a test where the API logs on purpose. */
export function ignore(): void {
  // No test asserts on what a service logs.
}

/** The fake Soren's answers; each one left out is the default. */
export interface FakeSorenAnswers {
  /** `GET /api/sources`; `sorenSources()` by default. */
  readonly sources?: () => Answer;
  /** `POST /api/search`; `sorenSearch([sorenHit()])` by default. */
  readonly search?: () => Answer;
  /** `GET /api/passages/{id}`; `sorenPassage({ id })` by default. */
  readonly passage?: (id: string) => Answer;
}

/**
 * A stand-in Soren that answers its three routes with `answers`, anything
 * else with a 404, and records each request in `asked`.
 */
export function fakeSoren(answers: FakeSorenAnswers = {}): {
  readonly soren: Soren;
  readonly asked: Asked[];
} {
  const asked: Asked[] = [];
  const soren: Soren = async (request) => {
    const call = await askedOf(request);
    asked.push(call);
    const passageId = passagePath.exec(call.path)?.groups?.id;
    if (call.method === "GET" && call.path === "/api/sources") {
      return await (answers.sources ?? (() => json(sorenSources())))();
    }
    if (call.method === "POST" && call.path === "/api/search") {
      return await (
        answers.search ?? (() => json(sorenSearch([sorenHit()])))
      )();
    }
    if (call.method === "GET" && passageId !== undefined) {
      return await (answers.passage ?? ((id) => json(sorenPassage({ id }))))(
        passageId,
      );
    }
    return json({ detail: "Not Found" }, notFound);
  };
  return { soren, asked };
}

/** What Soren was asked apart from its sources. */
export function searchesOf(asked: readonly Asked[]): Asked[] {
  return asked.filter(({ path }) => path !== "/api/sources");
}

export interface SearchOnTheApiOptions {
  /** Stands in for Soren; `fakeSoren()` by default. */
  readonly soren?: Soren;
  /** The token the adapter sends; the known one by default. */
  readonly token?: string | undefined;
  /** The API's log; by default, any log fails the test. */
  readonly log?: Log;
  /** Collects each request the adapter sends, by path and query. */
  readonly sent?: Asked[];
}

/** The Search adapter on the real API, in-process, recording its routes in `used`. */
export async function searchOnTheApi(
  used: Set<string>,
  onTheApi: SearchOnTheApiOptions = {},
) {
  const send = recording(
    createApi({
      pool: await freshDatabase(),
      log: onTheApi.log ?? failingOnLog(),
      verifyToken: acceptTheKnownToken,
      assistant: assistantNeverCalled(),
      soren: onTheApi.soren ?? fakeSoren().soren,
    }),
    offered,
    used,
  );
  return createHttpSearchApi({
    baseUrl: "http://api.test",
    accessToken: tokenSource("token" in onTheApi ? onTheApi.token : aliceToken),
    fetch: async (input, init) => {
      onTheApi.sent?.push(await askedOf(new Request(input, init)));
      return await send(input, init);
    },
  });
}

export type { Asked };
