import { err, ok, type Result } from "@nanite/lib";
import type {
  FacetOption,
  Passage,
  SearchApi,
  SearchError,
  SearchPage,
  SearchRequest,
} from "@nanite/use-cases";
import { z } from "zod";
import type { AccessTokenSource } from "../shared/accessToken";
import { apiRoot, describeCause, errorText } from "./responses";

const badRequest = 400;

/** The IDs a URL would read as path steps rather than as a segment. */
const dotSegments: ReadonlySet<string> = new Set([".", ".."]);

const facetOptionSchema: z.ZodType<FacetOption> = z.object({
  value: z.string(),
  label: z.string(),
  count: z.number().int().nonnegative().nullable(),
  parent: z.string().exactOptional(),
});

const passageSummaryFields = {
  ref: z.object({ collectionId: z.string().min(1), id: z.string().min(1) }),
  title: z.string(),
  summary: z.string(),
  details: z.array(z.object({ label: z.string(), value: z.string() })),
};

/**
 * A page of `POST /v0/search` as the API sends it. Options for a Collection or
 * Filter this app does not know are kept, and ignored where nothing reads
 * them; a Collection with no options is not a failure. Fields the schema does
 * not name are ignored.
 */
const searchPageSchema: z.ZodType<SearchPage> = z.object({
  passages: z.array(z.object(passageSummaryFields)),
  total: z.number().int().nonnegative(),
  next: z.string().min(1).nullable(),
  options: z.record(
    z.string(),
    z.record(z.string(), z.array(facetOptionSchema)),
  ),
});

/** The passage route's answer: the Passage, or `null` when there is none. */
const passageAnswerSchema = z
  .object({
    passage: z
      .object({
        ...passageSummaryFields,
        text: z.string(),
        source: z.string(),
      })
      .nullable(),
  })
  .transform(({ passage }): Passage | undefined => passage ?? undefined);

type Outcome<T> = Result<T, SearchError>;

function unavailable(detail: string): Outcome<never> {
  return err({ kind: "unavailable", detail });
}

/** The body of `POST /v0/search` for `request`: each Filter value with its kind, and the cursor when given. */
function searchBody({ query, collections, cursor }: SearchRequest): string {
  return JSON.stringify({
    query,
    collections: collections.map(({ collectionId, filters }) => ({
      collectionId,
      filters,
    })),
    ...(cursor === undefined ? {} : { cursor }),
  });
}

/** `id` as one path segment, or `undefined` for `.` and `..`, which a URL reads as path steps. */
function segment(id: string): string | undefined {
  // `encodeURIComponent` leaves "." and ".." as they are, and a URL drops
  // them as path steps, so they would reach another route.
  return dotSegments.has(id) ? undefined : encodeURIComponent(id);
}

interface Options {
  readonly root: string;
  readonly accessToken: AccessTokenSource;
  readonly send: typeof fetch;
}

/** A request to the API: `GET path`, or `POST path` with a JSON `body`. */
interface Call {
  readonly path: string;
  readonly body?: string;
}

/** The method, headers and body of a request with `body` (a `GET` without one), signed in with `token`. */
function requestInit(body: string | undefined, token: string): RequestInit {
  const authorization = `Bearer ${token}`;
  return body === undefined
    ? { method: "GET", headers: { authorization } }
    : {
        method: "POST",
        headers: { authorization, "content-type": "application/json" },
        body,
      };
}

/** The 2xx `response` to `sent`, read with `schema`. */
async function answerOf<T>(
  response: Response,
  sent: string,
  schema: z.ZodType<T>,
  signal: AbortSignal,
): Promise<Outcome<T>> {
  const cannotRead = `${sent} sent what this app cannot read`;
  let text: string;
  try {
    text = await response.text();
  } catch (cause) {
    return unavailable(
      signal.aborted
        ? `${sent} was aborted.`
        : `${sent} could not be read: ${describeCause(cause)}`,
    );
  }
  let answer: unknown;
  try {
    answer = JSON.parse(text);
  } catch {
    return unavailable(`${cannotRead}: the body is not JSON.`);
  }
  const parsed = schema.safeParse(answer);
  return parsed.success
    ? ok(parsed.data)
    : unavailable(`${cannotRead}:\n${z.prettifyError(parsed.error)}`);
}

/**
 * `call` on the API, its answer read with `schema`. Every expected failure is
 * an `err`: a 400 is `rejected` with the API's `error`; anything else that
 * goes wrong, including an aborted `signal`, is `unavailable`. The detail
 * names the method and path only, never the body, which holds what the User
 * typed.
 */
async function request<T>(
  { root, accessToken, send }: Options,
  { path, body }: Call,
  schema: z.ZodType<T>,
  signal: AbortSignal,
): Promise<Outcome<T>> {
  const method = body === undefined ? "GET" : "POST";
  const sent = `${method} ${path}`;
  if (signal.aborted) {
    return unavailable(`${sent} was aborted.`);
  }
  const token = await accessToken();
  if (signal.aborted) {
    return unavailable(`${sent} was aborted.`);
  }
  if (token === undefined) {
    return unavailable(`${sent} was not sent: there is no access token.`);
  }
  let response: Response;
  try {
    response = await send(`${root}${path}`, {
      ...requestInit(body, token),
      signal,
    });
  } catch (cause) {
    return unavailable(
      signal.aborted
        ? `${sent} was aborted.`
        : `${sent} could not be sent: ${describeCause(cause)}`,
    );
  }
  if (signal.aborted) {
    await response.body?.cancel().catch(() => undefined);
    return unavailable(`${sent} was aborted.`);
  }
  if (!response.ok) {
    const error = await errorText(response);
    return response.status === badRequest
      ? err({ kind: "rejected", reason: error })
      : unavailable(`${sent} failed with ${response.status}: ${error}`);
  }
  return await answerOf(response, sent, schema, signal);
}

export interface HttpSearchApiOptions {
  /** Where the API is served, e.g. "/api" or "http://localhost:8787". */
  readonly baseUrl: string;
  /** The signed-in User's access token, sent as a Bearer token. */
  readonly accessToken: AccessTokenSource;
  /** Defaults to the global `fetch`; tests route it into the API in-process. */
  readonly fetch?: typeof fetch;
}

/**
 * Search, through the API service (`services/api`), which asks Soren: Pages at
 * `POST /v0/search` and Passages at
 * `GET /v0/collections/:collectionId/passages/:id`, with the access token as a
 * Bearer token.
 *
 * - `search` sends the query, each chosen Collection with its Filters (each
 *   value with its kind), and the cursor when given.
 * - `passage` answers `ok(undefined)` when the API has no Passage with that
 *   reference, and for a Collection ID or ID of `.` or `..` without asking,
 *   since a URL cannot carry them as a path segment.
 * - A 400 is `rejected`, with the API's `error` as the reason.
 * - Every other failure is `unavailable`, with a `detail` naming what
 *   happened: no access token (nothing is sent), a request `fetch` cannot
 *   send, any other non-2xx status (with the API's `error` text), and a body
 *   that is not JSON, fails while it is read, or fails the schema.
 * - Each honours `signal`: once it aborts, the request is cancelled and the
 *   answer is `unavailable`. Neither ever rejects for an expected failure.
 */
export function createHttpSearchApi({
  baseUrl,
  accessToken,
  fetch: send = fetch,
}: HttpSearchApiOptions): SearchApi {
  const options: Options = { root: apiRoot(baseUrl), accessToken, send };
  return {
    search: (search, signal) =>
      request(
        options,
        { path: "/v0/search", body: searchBody(search) },
        searchPageSchema,
        signal,
      ),
    passage: (ref, signal) => {
      const collectionId = segment(ref.collectionId);
      const id = segment(ref.id);
      return collectionId === undefined || id === undefined
        ? Promise.resolve(ok(undefined))
        : request(
            options,
            { path: `/v0/collections/${collectionId}/passages/${id}` },
            passageAnswerSchema,
            signal,
          );
    },
  };
}
