import {
  type ApiDependencies,
  createApi,
  type Log,
  type VerifyToken,
} from "@nanite/service-api";
import type { PassageSummary, SearchFacets } from "@nanite/use-cases";
import type { AccessTokenSource } from "../../shared/accessToken";
import { createHttpSearchApi } from "../httpSearchApi";
import {
  assistantNeverCalled,
  failingOnLog,
  offered,
  recording,
  sorenNeverCalled,
} from "./contract";
import { freshDatabase } from "./database";

// What `httpSearchApi.contract.test.ts` runs the Search adapter on: the API,
// in-process, with a stand-in Soren that answers in Soren's own shape
// (Soren's `src/soren/api/search.py`), only the fields the API reads. Soren
// cannot run in-process, so the API's `soren` is faked.

type Soren = ApiDependencies["soren"];

const ok = 200;

const aliceToken = "alice-access-token";

const acceptTheKnownToken: VerifyToken = (token) =>
  Promise.resolve(
    token === aliceToken ? { id: "user-1", name: "alice" } : undefined,
  );

// Soren's field names that are not camelCase, kept out of the object literals.
const sectionPath = "section_path";

/** A request's path, and its query as an object. */
interface Asked {
  readonly path: string;
  readonly query: Record<string, string>;
}

function askedOf(url: string): Asked {
  const { pathname, searchParams } = new URL(url);
  return { path: pathname, query: Object.fromEntries(searchParams) };
}

export type { Asked };

/** The one token the API accepts here. */
export const knownToken = aliceToken;

export const eraLabel = "era_label";
export const traditionLabels = "tradition_labels";
export const nextOffset = "next_offset";

/** The text of `sorenPassage`, and so of the Passage the API makes of it. */
export const passageText =
  "Great art thou, O Lord, and greatly to be praised; great is thy power, and of thy wisdom there is no number.";

export function tokenSource(token: string | undefined): AccessTokenSource {
  return () => Promise.resolve(token);
}

/** A `log` that does nothing, for a test where the API logs on purpose. */
export function ignore(): void {
  // No test asserts on what a service logs.
}

/** A response with `body` as JSON. */
export function json(body: unknown, status = ok): Response {
  return Response.json(body, { status });
}

/** Passage IDs as Soren gives them: UUIDs (version 5, lowercase). */
export const passageIds = {
  confessions: "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
  verse: "4d61930e-18b5-5c19-9f8a-53f8d837810b",
  missing: "eb814fca-32f0-5204-8941-6fe23b2c607c",
} as const;

/** One hit of Soren's `GET /api/search`, unless `fields` change it. */
export function sorenHit(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    id: passageIds.confessions,
    kind: "text",
    title: "Confessions",
    label: "Chapter 1",
    [sectionPath]: ["Book I", "Chapter 1"],
    by: "Augustine of Hippo",
    [eraLabel]: "300–600",
    [traditionLabels]: ["Early church"],
    where: "Confessions › Book I › Chapter 1",
    snippet: "Great art thou, O Lord, and <b>greatly</b> to be praised",
    ...fields,
  };
}

/** Soren's answer to `GET /api/search`, with `hits` and a few facets. */
export function sorenSearch(
  hits: readonly Record<string, unknown>[],
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    total: hits.length,
    [nextOffset]: null,
    hits,
    facets: {
      authors: [{ key: "augustine", name: "Augustine of Hippo", count: 12 }],
      eras: [{ key: "300-600", name: "300–600", count: 12 }],
      traditions: [
        {
          key: "protestant",
          name: "Protestant",
          count: 3,
          families: [{ key: "anglican", name: "Anglican", count: 2 }],
        },
      ],
    },
    ...fields,
  };
}

/** Soren's answer to `GET /api/passages/{id}`, unless `fields` change it. */
export function sorenPassage(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  const { snippet: _snippet, ...placed } = sorenHit();
  return { ...placed, text: passageText, ...fields };
}

/** The facets the API makes of `sorenSearch`'s. */
export const facets: SearchFacets = {
  types: [
    { value: "writings", label: "Writings", count: null },
    { value: "bible", label: "Bible", count: null },
  ],
  authors: [{ value: "augustine", label: "Augustine of Hippo", count: 12 }],
  eras: [{ value: "300-600", label: "300–600", count: 12 }],
  traditions: [
    { value: "protestant", label: "Protestant", count: 3 },
    { value: "anglican", label: "Protestant (Anglican)", count: 2 },
  ],
};

/** The Passage the API makes of `sorenHit()`, as a search lists it. */
export const confessions: PassageSummary = {
  id: passageIds.confessions,
  title: "Chapter 1",
  author: "Augustine of Hippo",
  work: "Confessions",
  era: "300–600",
  traditions: ["Early church"],
  summary: "Great art thou, O Lord, and greatly to be praised",
};

/**
 * A stand-in Soren that answers each request with `answer()`, and records
 * each request's path and query in `asked`.
 */
export function fakeSoren(answer: () => Response | Promise<Response>): {
  readonly soren: Soren;
  readonly asked: Asked[];
} {
  const asked: Asked[] = [];
  const soren: Soren = async (request) => {
    asked.push(askedOf(request.url));
    return await answer();
  };
  return { soren, asked };
}

export interface SearchOnTheApiOptions {
  /** Stands in for Soren; by default, any call fails the test. */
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
  options: SearchOnTheApiOptions = {},
) {
  const send = recording(
    createApi({
      pool: await freshDatabase(),
      log: options.log ?? failingOnLog(),
      verifyToken: acceptTheKnownToken,
      assistant: assistantNeverCalled(),
      soren: options.soren ?? sorenNeverCalled(),
    }),
    offered,
    used,
  );
  return createHttpSearchApi({
    baseUrl: "http://api.test",
    accessToken: tokenSource("token" in options ? options.token : aliceToken),
    fetch: (input, init) => {
      options.sent?.push(askedOf(new Request(input, init).url));
      return send(input, init);
    },
  });
}
