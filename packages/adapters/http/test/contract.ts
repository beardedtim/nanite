import {
  type ApiDependencies,
  createApi,
  type Log,
  type VerifyToken,
} from "@nanite/service-api";
import { Pool } from "pg";
import { onTestFinished } from "vitest";

// What every contract test uses to run a client adapter against the API
// in-process, and to check which routes the client uses.

type Api = ReturnType<typeof createApi>;

const notFound = 404;

// A `pg` pool connects on its first query, so an API built on this never
// connects as long as only its route table is read.
const neverUsedUrl = "postgres://nobody@localhost:1/nowhere";

function ignore(): void {
  // The route table's API serves no request.
}

const refuseEveryToken: VerifyToken = () => Promise.resolve(undefined);

const noAssistant: ApiDependencies["assistant"] = () =>
  Promise.reject(new Error("The route table's API serves no request."));

const noSoren: ApiDependencies["soren"] = () =>
  Promise.reject(new Error("The route table's API serves no request."));

/** Every route the API offers, as "METHOD /path/:param". */
function offeredRoutes(routes: Api["routes"]): ReadonlySet<string> {
  // `ALL` entries are middleware, not routes. A Set, because middleware
  // written inline on a route repeats its entry.
  return new Set(
    routes
      .filter((route) => route.method !== "ALL")
      .map((route) => `${route.method} ${route.path}`),
  );
}

// `:param` matches one non-empty segment; every other segment must be equal.
function matches(route: string, method: string, path: string): boolean {
  const [routeMethod, routePath = ""] = route.split(" ");
  const routeSegments = routePath.split("/");
  const segments = path.split("/");
  return (
    routeMethod === method &&
    routeSegments.length === segments.length &&
    routeSegments.every((segment, index) => {
      const actual = segments[index] ?? "";
      return segment.startsWith(":") ? actual !== "" : segment === actual;
    })
  );
}

/** Every route the API offers, read from an API that serves no request. */
export const offered: ReadonlySet<string> = offeredRoutes(
  createApi({
    pool: new Pool({ connectionString: neverUsedUrl }),
    log: ignore,
    verifyToken: refuseEveryToken,
    assistant: noAssistant,
    soren: noSoren,
  }).routes,
);

/**
 * A `fetch` that serves each request from `api` in-process, and adds the
 * route it matched to `seen`. A request no offered route matches is answered
 * with a 404 and fails the test when it finishes, naming the request. (The
 * adapter turns a rejected `fetch` into an err, so throwing here would let a
 * test that expects a failure pass.)
 */
export function recording(
  api: Api,
  routes: ReadonlySet<string>,
  seen: Set<string>,
): typeof fetch {
  const missing: string[] = [];
  onTestFinished(() => {
    if (missing.length > 0) {
      throw new Error(
        `the client uses a route the API does not offer: ${missing.join(", ")}`,
      );
    }
  });
  return async (input, init) => {
    const request = new Request(input, init);
    const path = new URL(request.url).pathname;
    const route = [...routes].find((candidate) =>
      matches(candidate, request.method, path),
    );
    if (route === undefined) {
      missing.push(`${request.method} ${path}`);
      return Response.json(
        { error: "The API does not offer this route." },
        { status: notFound },
      );
    }
    seen.add(route);
    return await api.fetch(request);
  };
}

// A 500 in the contract run is a bug, even when the client turns it into an
// err the test expected.
export function failingOnLog(): Log {
  const causes: unknown[] = [];
  onTestFinished(() => {
    if (causes.length > 0) {
      throw new Error(`the API logged ${causes.length} failure(s)`, {
        cause: causes,
      });
    }
  });
  return (_message, cause) => {
    causes.push(cause);
  };
}

/**
 * An `assistant` for a contract test that must never reach the Assistant
 * service. A call fails the test when it ends, naming the request. (The API
 * turns a rejected call into a 502, so rejecting alone could pass unnoticed.)
 */
export function assistantNeverCalled(): ApiDependencies["assistant"] {
  const calls: string[] = [];
  onTestFinished(() => {
    if (calls.length > 0) {
      throw new Error(`the API reached the Assistant: ${calls.join(", ")}`);
    }
  });
  return (request) => {
    calls.push(`${request.method} ${request.url}`);
    return Promise.reject(new Error("This test never reaches the Assistant."));
  };
}

/**
 * A `soren` for a contract test that must never reach Soren. A call fails the
 * test when it ends, naming the request. (The API turns a rejected call into
 * a 502, so rejecting alone could pass unnoticed.)
 */
export function sorenNeverCalled(): ApiDependencies["soren"] {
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
