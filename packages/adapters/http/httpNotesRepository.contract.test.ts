import { createApi, type Log, type VerifyToken } from "@nanite/service-api";
import postgres from "postgres";
import { describe, expect, it, onTestFinished } from "vitest";
import { aNote, describeNotesRepository } from "../shared/notesRepositorySuite";
import { createHttpNotesRepository } from "./httpNotesRepository";
import { freshDatabase } from "./test/database";

type Api = ReturnType<typeof createApi>;

const cannotBeSaved = /cannot be saved/u;
const refusedId =
  /^Note "note-1" cannot be saved:\n✖ Invalid UUID\n {2}→ at id$/u;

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
 * route it matched to `seen`. A request no offered route matches throws at
 * once, so a missing route is named instead of answered with a 404.
 */
function recording(
  api: Api,
  routes: ReadonlySet<string>,
  seen: Set<string>,
): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    const path = new URL(request.url).pathname;
    const route = [...routes].find((candidate) =>
      matches(candidate, request.method, path),
    );
    if (route === undefined) {
      throw new Error(
        `the client uses a route the API does not offer: ${request.method} ${path}`,
      );
    }
    seen.add(route);
    return await api.fetch(request);
  };
}

// A 500 in the contract run is a bug, even when the client turns it into a
// rejection the test expected.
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
  it("rejects a note the API refuses, with the API's reason", async () => {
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
    await expect(notes.save(aNote({ id: "note-1" }))).rejects.toThrow(
      refusedId,
    );
  });

  it("rejects with the status and the API's error when the API fails", async () => {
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

    await expect(notes.list()).rejects.toThrow(
      "GET /notes failed with 500: Something went wrong.",
    );
    expect(logged).toStrictEqual(["Request failed"]);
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
      await notes.save(aNote());

      await expect(notes.get(id)).resolves.toBeUndefined();
      await expect(notes.delete(id)).resolves.toBeUndefined();
      await expect(notes.list()).resolves.toStrictEqual([aNote()]);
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

    await expect(notes.save(aNote({ id }))).rejects.toThrow(cannotBeSaved);
  });
});

describe("httpNotesRepository when the API answers 200 with a body that is not JSON", () => {
  it("rejects with its own message", async () => {
    const notes = createHttpNotesRepository({
      baseUrl: "http://api.test",
      fetch: () => Promise.resolve(new Response("<html>", { status: 200 })),
    });

    await expect(notes.list()).rejects.toThrow(
      "GET /notes sent what this app cannot read as notes: the body is not JSON.",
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
