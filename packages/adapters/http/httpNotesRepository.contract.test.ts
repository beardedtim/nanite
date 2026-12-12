import { err, ok } from "@nanite/lib";
import { createApi, type Log, type VerifyToken } from "@nanite/service-api";
import postgres from "postgres";
import { describe, expect, it, onTestFinished } from "vitest";
import { aNote, describeNotesRepository } from "../shared/notesRepositorySuite";
import { createHttpNotesRepository } from "./httpNotesRepository";
import { freshDatabase } from "./test/database";

type Api = ReturnType<typeof createApi>;

const notFound = 404;

// postgres.js connects lazily, so an API built on this never connects as long
// as only its route table is read.
const neverUsedUrl = "postgres://nobody@localhost:1/nowhere";

function ignore(): void {
  // The route table's API serves no request.
}

// The notes routes are public, so no request here sends a token. One that
// reached /v0 would get a 401.
const refuseEveryToken: VerifyToken = () => Promise.resolve(undefined);

// Routes the API offers that no client adapter uses, on purpose. Each bends
// ADR 0002 and needs its reason; the last test fails for any other route.
const unusedOnPurpose: ReadonlySet<string> = new Set([
  // The mock that proves the authenticated /v0 router (it answers the signed-in
  // user's ID). It goes when the first real route moves under /v0. Only this
  // route is excepted, not /v0 as a whole, so later /v0 routes are checked.
  "GET /v0/hello",
]);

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

/**
 * A `fetch` that serves each request from `api` in-process, and adds the
 * route it matched to `seen`. A request no offered route matches is answered
 * with a 404 and fails the test when it finishes, naming the request. (The
 * adapter turns a rejected `fetch` into an err, so throwing here would let a
 * test that expects a failure pass.)
 */
function recording(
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
function failingOnLog(): Log {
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

const offered = offeredRoutes(
  createApi({
    sql: postgres(neverUsedUrl),
    log: ignore,
    verifyToken: refuseEveryToken,
  }).routes,
);
const used = new Set<string>();

describeNotesRepository("httpNotesRepository", async () => {
  const api = createApi({
    sql: await freshDatabase(),
    log: failingOnLog(),
    verifyToken: refuseEveryToken,
  });
  return createHttpNotesRepository({
    baseUrl: "http://api.test",
    fetch: recording(api, offered, used),
  });
});

// What the shared suite cannot reach: answers only the API gives.
describe("httpNotesRepository", () => {
  it("reports a note the API refuses as rejected, with the API's reason", async () => {
    const notes = createHttpNotesRepository({
      baseUrl: "http://api.test",
      fetch: recording(
        createApi({
          sql: await freshDatabase(),
          log: failingOnLog(),
          verifyToken: refuseEveryToken,
        }),
        offered,
        used,
      ),
    });

    // Valid for every adapter, but the API takes only UUIDv7 IDs.
    await expect(notes.save(aNote({ id: "note-1" }))).resolves.toStrictEqual(
      err({ kind: "rejected", reason: "✖ Invalid UUID\n  → at id" }),
    );
  });

  it("reports the status and the API's error as unavailable when the API fails", async () => {
    const sql = await freshDatabase();
    await sql.end();
    const logged: string[] = [];
    const notes = createHttpNotesRepository({
      baseUrl: "http://api.test/",
      fetch: recording(
        createApi({
          sql,
          log: (message) => logged.push(message),
          verifyToken: refuseEveryToken,
        }),
        offered,
        used,
      ),
    });

    await expect(notes.list()).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail: "GET /notes failed with 500: Something went wrong.",
      }),
    );
    expect(logged).toStrictEqual(["Request failed"]);
  });

  // Only `fetch` failing is an outage: a throw from this adapter's own code is
  // a bug, so it must reject.
  it("rejects instead of reporting an outage when a note cannot be written as JSON", async () => {
    const notes = createHttpNotesRepository({
      baseUrl: "http://api.test",
      fetch: () => Promise.resolve(new Response(null, { status: 204 })),
    });
    // The schema keeps fields it does not know; JSON cannot hold a BigInt.
    const unserialisable = { ...aNote(), extra: 1n };

    await expect(notes.save(unserialisable)).rejects.toThrow(TypeError);
  });

  it("reports a body that fails while it is read as unavailable", async () => {
    const failingBody = new ReadableStream({
      start(controller) {
        controller.error(new TypeError("network error"));
      },
    });
    const notes = createHttpNotesRepository({
      baseUrl: "http://api.test",
      fetch: () => Promise.resolve(new Response(failingBody, { status: 200 })),
    });

    await expect(notes.list()).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail: "GET /notes could not be read: TypeError: network error",
      }),
    );
  });

  it("reports a request that cannot be sent as unavailable", async () => {
    const notes = createHttpNotesRepository({
      baseUrl: "http://api.test",
      fetch: () => Promise.reject(new TypeError("fetch failed")),
    });

    await expect(notes.list()).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail: "GET /notes could not be sent: TypeError: fetch failed",
      }),
    );
  });
});

// Dot segments, as IDs: URL parsing would turn `/notes/.` into `/notes/`.
describe("httpNotesRepository with the IDs . and ..", () => {
  it.each([".", ".."])(
    "finds nothing for %s and deletes it as done",
    async (id) => {
      const notes = createHttpNotesRepository({
        baseUrl: "http://api.test",
        fetch: recording(
          createApi({
            sql: await freshDatabase(),
            log: failingOnLog(),
            verifyToken: refuseEveryToken,
          }),
          offered,
          used,
        ),
      });
      await expect(notes.save(aNote())).resolves.toStrictEqual(ok());

      await expect(notes.get(id)).resolves.toStrictEqual(ok(undefined));
      await expect(notes.delete(id)).resolves.toStrictEqual(ok());
      await expect(notes.list()).resolves.toStrictEqual(ok([aNote()]));
    },
  );

  it.each([".", ".."])("refuses to save a note with the ID %s", async (id) => {
    const notes = createHttpNotesRepository({
      baseUrl: "http://api.test",
      fetch: recording(
        createApi({
          sql: await freshDatabase(),
          log: failingOnLog(),
          verifyToken: refuseEveryToken,
        }),
        offered,
        used,
      ),
    });

    await expect(notes.save(aNote({ id }))).resolves.toStrictEqual(
      err({
        kind: "rejected",
        reason: '✖ An ID cannot be "." or "..": it cannot go into a URL path.',
      }),
    );
  });
});

describe("httpNotesRepository when the API answers 200 with a body that is not JSON", () => {
  it("reports it as unreadable, with its own message", async () => {
    const notes = createHttpNotesRepository({
      baseUrl: "http://api.test",
      fetch: () => Promise.resolve(new Response("<html>", { status: 200 })),
    });

    await expect(notes.list()).resolves.toStrictEqual(
      err({
        kind: "unreadable",
        detail:
          "GET /notes sent what this app cannot read as notes: the body is not JSON.",
      }),
    );
  });
});

// Must stay the last test in the file: tests in one file run in the order they
// are defined, and this one reads what every test before it used. Run alone
// (`-t`) or after a failure above, it reports routes as unused that are not.
describe("the API and its clients", () => {
  it("offers no route that no client adapter uses", () => {
    expect(
      [...offered].filter(
        (route) => !(used.has(route) || unusedOnPurpose.has(route)),
      ),
    ).toStrictEqual([]);
  });
});
