// Stand-ins for the API's `soren` dependency, and Soren's answers in its own
// shape (Soren's `src/soren/api/search.py`).
import { Pool } from "pg";
import { onTestFinished } from "vitest";
import { type ApiDependencies, createApi } from "../src/api";
import { assistantNeverCalled } from "./assistant";
import { signToken, verifier } from "./tokens";

type Soren = ApiDependencies["soren"];

const ok = 200;

// The search routes never reach the database, and a `pg` pool connects on its
// first query, so this pool never opens a connection.
const neverUsed = new Pool({
  connectionString: "postgres://nobody@localhost:1/nowhere",
});

function ignoreLog(): void {
  // No test reads what the API logs.
}

// Soren's field names that are not camelCase, kept out of the object literals.
const externalId = "external_id";
const authorId = "author_id";
const authorName = "author_name";
const collectionName = "collection_name";
const sectionPath = "section_path";
const unitKey = "unit_key";
const isNote = "is_note";
const eraLabel = "era_label";
const traditionLabels = "tradition_labels";
const nextOffset = "next_offset";
const previousId = "previous_id";
const nextId = "next_id";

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

/** A stand-in Soren that records each request's URL and answers with `answer(request)`. */
export function recordingSoren(
  answer: (request: Request) => Response | Promise<Response>,
): { readonly soren: Soren; readonly received: URL[] } {
  const received: URL[] = [];
  const soren: Soren = async (request) => {
    received.push(new URL(request.url));
    return await answer(request);
  };
  return { soren, received };
}

/** A stand-in Soren that never answers, whatever its request's signal says. */
export function silentSoren(): Soren {
  return () =>
    new Promise<Response>(() => {
      // Never settles.
    });
}

/** Passage IDs as Soren gives them: UUIDs (version 5, lowercase). */
export const passageIds = {
  confessions: "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
  confessionsNext: "63e53c41-ad89-5955-8ca1-cdf761697889",
  note: "a4cf15e0-1534-5b81-b97d-50c6550b1ae4",
  verse: "4d61930e-18b5-5c19-9f8a-53f8d837810b",
  missing: "eb814fca-32f0-5204-8941-6fe23b2c607c",
} as const;

/** A response with `body` as JSON. */
export function json(body: unknown, status = ok): Response {
  return Response.json(body, { status });
}

/** A hit of `GET /api/search`, from a CCEL book, unless `fields` change it. */
export function sorenHit(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    id: passageIds.confessions,
    source: "ccel",
    kind: "text",
    [externalId]: "augustine/confessions/1.1",
    title: "Confessions",
    [authorId]: "augustine",
    [authorName]: "Augustine of Hippo",
    credit: "single",
    era: "300-600",
    traditions: ["early"],
    collection: "augustine/confessions",
    [collectionName]: "Confessions",
    [sectionPath]: ["Book I", "Chapter 1"],
    [unitKey]: "1.1",
    ref: null,
    label: "Chapter 1",
    url: "https://ccel.org/ccel/augustine/confessions",
    editorial: false,
    where: "Confessions › Book I › Chapter 1",
    by: "Augustine of Hippo",
    [isNote]: false,
    [eraLabel]: "300–600",
    [traditionLabels]: ["Early church"],
    score: 12.5,
    snippet: "Great art thou, O Lord, and <b>greatly</b> to be praised",
    ...fields,
  };
}

/** Soren's answer to `GET /api/search`: one hit and a few facets, unless `fields` change it. */
export function sorenSearch(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    query: "grace",
    total: 1,
    offset: 0,
    limit: 10,
    [nextOffset]: null,
    hits: [sorenHit()],
    facets: {
      authors: [{ key: "augustine", name: "Augustine of Hippo", count: 1 }],
      eras: [{ key: "300-600", name: "300–600", count: 1 }],
      traditions: [{ key: "early", name: "Early church", count: 1 }],
      translations: [],
    },
    ...fields,
  };
}

/** Soren's answer to `GET /api/passages/{id}`, unless `fields` change it. */
export function sorenPassage(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  const { score: _score, snippet: _snippet, ...placed } = sorenHit();
  return {
    ...placed,
    seq: 0,
    text: "Great art thou, O Lord, and greatly to be praised; great is thy power, and of thy wisdom there is no number.",
    notes: [],
    [previousId]: null,
    [nextId]: passageIds.confessionsNext,
    ...fields,
  };
}

/** The API, accepting the tests' tokens, on the stand-in Soren `soren`. */
export function apiOnSoren(
  soren: Soren,
  options: { readonly sorenTimeLimitMs?: number } = {},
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
  options: {
    readonly token?: string | undefined;
    readonly signal?: AbortSignal;
  } = {},
): Promise<Response> {
  const token = "token" in options ? options.token : await signToken();
  return await api.request(path, {
    headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
}

/** The path of `GET /v0/search` with `query`. */
export function searchPath(query: Readonly<Record<string, string>>): string {
  return `/v0/search?${new URLSearchParams(query).toString()}`;
}

/** What Soren was asked: each request's path and query parameters. */
export function asked(
  received: readonly URL[],
): { path: string; query: Record<string, string> }[] {
  return received.map((url) => ({
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
  }));
}
