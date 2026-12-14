import { err, ok } from "@nanite/lib";
import { createApi, type VerifyToken } from "@nanite/service-api";
import { describe, expect, it } from "vitest";
import { aNote, describeNotesRepository } from "../shared/notesRepositorySuite";
import { createHttpNotesRepository } from "./httpNotesRepository";
import {
  assistantNeverCalled,
  failingOnLog,
  offered,
  recording,
  sorenNeverCalled,
} from "./test/contract";
import { freshDatabase } from "./test/database";
import { routesOwnedBy } from "./test/routeOwners";

// The notes routes are public, so no request here sends a token. One that
// reached /v0 would get a 401.
const refuseEveryToken: VerifyToken = () => Promise.resolve(undefined);

const used = new Set<string>();

describeNotesRepository("httpNotesRepository", async () => {
  const api = createApi({
    pool: await freshDatabase(),
    log: failingOnLog(),
    verifyToken: refuseEveryToken,
    assistant: assistantNeverCalled(),
    soren: sorenNeverCalled(),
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
          pool: await freshDatabase(),
          log: failingOnLog(),
          verifyToken: refuseEveryToken,
          assistant: assistantNeverCalled(),
          soren: sorenNeverCalled(),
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
    const pool = await freshDatabase();
    await pool.end();
    const logged: string[] = [];
    const notes = createHttpNotesRepository({
      baseUrl: "http://api.test/",
      fetch: recording(
        createApi({
          pool,
          log: (message) => logged.push(message),
          verifyToken: refuseEveryToken,
          assistant: assistantNeverCalled(),
          soren: sorenNeverCalled(),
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
            pool: await freshDatabase(),
            log: failingOnLog(),
            verifyToken: refuseEveryToken,
            assistant: assistantNeverCalled(),
            soren: sorenNeverCalled(),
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
          pool: await freshDatabase(),
          log: failingOnLog(),
          verifyToken: refuseEveryToken,
          assistant: assistantNeverCalled(),
          soren: sorenNeverCalled(),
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
describe("httpNotesRepository and the API", () => {
  it("uses every route it owns", () => {
    expect(
      routesOwnedBy("notes").filter((route) => !used.has(route)),
    ).toStrictEqual([]);
  });
});
