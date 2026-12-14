// A fake Soren for the API's tests, speaking Soren's per-source contract
// (Soren's `src/soren/api/sources.py`): `GET /api/sources`, `POST /api/search`
// with its structured 422s, and `GET /api/passages/{id}`. Tests replace any of
// its answers to make Soren fail. Its answers are in `sorenAnswers.ts`, its
// checks of a search in `sorenChecks.ts`.
import { Pool } from "pg";
import { onTestFinished } from "vitest";
import { type ApiDependencies, createApi } from "../src/api";
import { assistantNeverCalled } from "./assistant";
import {
  json,
  passageIds,
  sorenPassage,
  sorenSearch,
  sorenSources,
} from "./sorenAnswers";
import { sorenRefusalOf } from "./sorenChecks";
import { signToken, verifier } from "./tokens";

type Soren = ApiDependencies["soren"];
type Answer = Response | Promise<Response>;

const notFound = 404;

/** The passage route's path, and the ID in it. */
const passagePath = /^\/api\/passages\/(?<id>[^/]+)$/u;

// The search routes never reach the database, and a `pg` pool connects on its
// first query, so this pool never opens a connection.
const neverUsed = new Pool({
  connectionString: "postgres://nobody@localhost:1/nowhere",
});

function ignoreLog(): void {
  // No test reads what the API logs.
}

interface RequestOptions {
  readonly token?: string | undefined;
  readonly signal?: AbortSignal;
}

async function headers(
  options: RequestOptions,
): Promise<Record<string, string>> {
  const token = "token" in options ? options.token : await signToken();
  return token === undefined ? {} : { authorization: `Bearer ${token}` };
}

/** One request the fake Soren received. */
export interface SorenCall {
  readonly method: string;
  /** The path, with its query when it has one. */
  readonly path: string;
  /** The JSON body of a `POST`; `undefined` for a `GET`. */
  readonly body: unknown;
}

/** The fake Soren's answers; each one left out is Soren's own. */
export interface FakeSorenAnswers {
  /** `GET /api/sources`. By default, `sorenSources()`. */
  readonly sources?: () => Answer;
  /** `POST /api/search`, once the request passes Soren's checks. By default, `sorenSearch()`. */
  readonly search?: (body: unknown) => Answer;
  /**
   * `POST /api/search` before Soren's checks, replacing them. By default,
   * Soren's 422 for a request it refuses, else `search`.
   */
  readonly searchUnchecked?: (body: unknown) => Answer;
  /** `GET /api/passages/{id}`. By default, `sorenPassage` for every ID but `missing`, which is a 404. */
  readonly passage?: (id: string) => Answer;
}

/**
 * A fake Soren, recording each request in `calls`. It answers its three
 * routes as Soren does (`answers` replaces any of them) and anything else
 * with a 404.
 */
export function fakeSoren(answers: FakeSorenAnswers = {}): {
  readonly soren: Soren;
  readonly calls: SorenCall[];
} {
  const calls: SorenCall[] = [];
  const sources = answers.sources ?? (() => json(sorenSources()));
  const search = answers.search ?? (() => json(sorenSearch()));
  const searchUnchecked =
    answers.searchUnchecked ??
    ((body: unknown) =>
      sorenRefusalOf(body, sorenSources().sources) ?? search(body));
  const passage =
    answers.passage ??
    ((id: string) =>
      id === passageIds.missing
        ? json({ detail: "Passage not found" }, notFound)
        : json(sorenPassage({ id })));
  const soren: Soren = async (request) => {
    const url = new URL(request.url);
    const body: unknown =
      request.method === "POST"
        ? await request.json().catch(() => "not JSON")
        : undefined;
    calls.push({
      method: request.method,
      path: `${url.pathname}${url.search}`,
      body,
    });
    const passageId = passagePath.exec(url.pathname)?.groups?.id;
    if (request.method === "GET" && url.pathname === "/api/sources") {
      return await sources();
    }
    if (request.method === "POST" && url.pathname === "/api/search") {
      return await searchUnchecked(body);
    }
    if (request.method === "GET" && passageId !== undefined) {
      return await passage(passageId);
    }
    return json({ detail: "Not Found" }, notFound);
  };
  return { soren, calls };
}

/** The calls to `POST /api/search` and the passage route: every call but those for the sources. */
export function searchCalls(calls: readonly SorenCall[]): SorenCall[] {
  return calls.filter(({ path }) => path !== "/api/sources");
}

/**
 * A `soren` for a test that must never reach Soren. A call fails the test when
 * it ends, naming the request. (The API turns a rejected call into a 502, so
 * rejecting alone could pass unnoticed.)
 */
export function sorenNeverCalled(): Soren {
  const calls: string[] = [];
  onTestFinished(() => {
    if (calls.length > 0) {
      throw new Error(`the API reached Soren: ${calls.join(", ")}`);
    }
  });
  return (request) => {
    calls.push(`${request.method} ${request.url}`);
    return Promise.reject(new Error("This test never reaches Soren."));
  };
}

/** A stand-in Soren that never answers, whatever its request's signal says. */
export function silentSoren(): Soren {
  return () =>
    new Promise<Response>(() => {
      // Never settles.
    });
}

/** The API, accepting the tests' tokens, on the stand-in Soren `soren`. */
export function apiOnSoren(
  soren: Soren,
  options: {
    readonly sorenTimeLimitMs?: number;
    readonly now?: () => number;
  } = {},
): ReturnType<typeof createApi> {
  return createApi({
    pool: neverUsed,
    log: ignoreLog,
    verifyToken: verifier(),
    assistant: assistantNeverCalled(),
    soren,
    ...options,
  });
}

/** `GET`s `path` with a valid token, or with none when `token` is `undefined`. */
export async function get(
  api: ReturnType<typeof createApi>,
  path: string,
  options: RequestOptions = {},
): Promise<Response> {
  return await api.request(path, {
    headers: await headers(options),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
}

/** `POST`s `body` as JSON (a string as it is) to `/v0/search`, with a valid token unless `token` says otherwise. */
export async function postSearch(
  api: ReturnType<typeof createApi>,
  body: unknown,
  options: RequestOptions = {},
): Promise<Response> {
  return await api.request("/v0/search", {
    method: "POST",
    headers: {
      ...(await headers(options)),
      "content-type": "application/json",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
}

/** A search of CCEL for "grace", with no Filters, unless `fields` change it. */
export function searchBody(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    query: "grace",
    collections: [{ collectionId: "ccel", filters: {} }],
    ...fields,
  };
}
