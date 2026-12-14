import { err, ok, type Result } from "@nanite/lib";
import type {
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

const facetOptionSchema = z.object({
  value: z.string(),
  label: z.string(),
  count: z.number().int().nonnegative().nullable(),
});

const passageSummaryFields = {
  id: z.string(),
  title: z.string(),
  author: z.string(),
  work: z.string(),
  era: z.string().nullable(),
  traditions: z.array(z.string()),
  summary: z.string(),
};

/**
 * A page of `GET /v0/search` as the API sends it. Fields the schema does not
 * name are ignored.
 */
const searchPageSchema: z.ZodType<SearchPage> = z.object({
  passages: z.array(z.object(passageSummaryFields)),
  total: z.number().int().nonnegative(),
  next: z.string().min(1).nullable(),
  facets: z.object({
    types: z.array(facetOptionSchema),
    authors: z.array(facetOptionSchema),
    eras: z.array(facetOptionSchema),
    traditions: z.array(facetOptionSchema),
  }),
});

/** `GET /v0/passages/:id`'s answer: the Passage, or `null` when there is none. */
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

/** The query of `GET /v0/search` for `request`: only the Filters that are set, and the cursor when given. */
function searchQuery({ query, filters, cursor }: SearchRequest): string {
  const params = new URLSearchParams({ q: query });
  for (const [name, value] of [
    ["type", filters.type],
    ["author", filters.author],
    ["era", filters.era],
    ["tradition", filters.tradition],
  ] as const) {
    if (value !== null) {
      params.set(name, value);
    }
  }
  if (cursor !== undefined) {
    params.set("cursor", cursor);
  }
  return params.toString();
}

interface Options {
  readonly root: string;
  readonly accessToken: AccessTokenSource;
  readonly send: typeof fetch;
}

/**
 * `GET {path}` on the API, read with `schema`. Every expected failure is an
 * `err`: a 400 is `rejected` with the API's `error`; anything else that goes
 * wrong, including an aborted `signal`, is `unavailable`.
 */
async function get<T>(
  { root, accessToken, send }: Options,
  path: string,
  schema: z.ZodType<T>,
  signal: AbortSignal,
): Promise<Outcome<T>> {
  // The query may hold what the User typed; the detail names the route only.
  const [route = path] = path.split("?");
  const sent = `GET ${route}`;
  const cannotRead = `${sent} sent what this app cannot read`;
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
      method: "GET",
      headers: { authorization: `Bearer ${token}` },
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
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return unavailable(`${cannotRead}: the body is not JSON.`);
  }
  const parsed = schema.safeParse(body);
  return parsed.success
    ? ok(parsed.data)
    : unavailable(`${cannotRead}:\n${z.prettifyError(parsed.error)}`);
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
 * `GET /v0/search` and Passages at `GET /v0/passages/:id`, with the access
 * token as a Bearer token.
 *
 * - `search` sends the query, only the Filters that are set (their Facet
 *   option values), and the cursor when given.
 * - `passage` answers `ok(undefined)` when the API has no Passage with that ID,
 *   and for `.` and `..` without asking, since a URL cannot carry them as a
 *   path segment.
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
    search: (request, signal) =>
      get(
        options,
        `/v0/search?${searchQuery(request)}`,
        searchPageSchema,
        signal,
      ),
    passage: (id, signal) =>
      // `encodeURIComponent` leaves "." and ".." as they are, and a URL drops
      // them as path steps, so they would reach another route: no Passage has
      // either ID.
      dotSegments.has(id)
        ? Promise.resolve(ok(undefined))
        : get(
            options,
            `/v0/passages/${encodeURIComponent(id)}`,
            passageAnswerSchema,
            signal,
          ),
  };
}
