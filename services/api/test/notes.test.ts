import { describe, expect, it } from "vitest";
import { groceries, listed, noteId, put, runningApi } from "./notes";

const ok = 200;
const noContent = 204;
const badRequest = 400;
const notFound = 404;
const failed = 500;

const otherId = "019b0a3e-7000-7a2b-8c3d-4e5f60718294";

// What `z.prettifyError` says about an ID that is not a UUIDv7.
const invalidUuidAtId = /✖ Invalid UUID\n {2}→ at id/u;

describe("the notes API", () => {
  it("gives back a note as it was put, unknown fields included", async () => {
    const { api } = await runningApi();
    const note = {
      ...groceries,
      pinned: true,
      extra: { tags: ["home"] },
      // Named like the store's own key and a column, which must not clash.
      unknownFields: { colour: "green" },
      // biome-ignore lint/style/useNamingConvention: a client's field named like a column.
      created_at: "yesterday",
    };

    const response = await put(api, `/notes/${noteId}`, note);

    expect(response.status).toBe(noContent);
    const read = await api.request(`/notes/${noteId}`);
    expect(read.status).toBe(ok);
    expect(await read.json()).toStrictEqual(note);
    expect(await listed(api)).toStrictEqual([note]);
  });

  it("lets a known field win over an unknown field of the same name", async () => {
    const { api, pool } = await runningApi();
    await put(api, `/notes/${noteId}`, groceries);
    // A field kept by an older version that did not know it yet.
    await pool.query("update notes set unknown_fields = $1", [
      JSON.stringify({ title: "Old title", pinned: true }),
    ]);

    const read = await api.request(`/notes/${noteId}`);

    expect(await read.json()).toStrictEqual({ ...groceries, pinned: true });
  });

  it("replaces a note put again under the same ID", async () => {
    const { api } = await runningApi();
    await put(api, `/notes/${noteId}`, { ...groceries, pinned: true });
    const replacement = {
      ...groceries,
      title: "Shopping",
      updatedAt: "2026-12-02T10:30:00.000Z",
      colour: "green",
    };

    const response = await put(api, `/notes/${noteId}`, replacement);

    expect(response.status).toBe(noContent);
    expect(await listed(api)).toStrictEqual([replacement]);
  });

  it("refuses a note whose ID is not a UUIDv7, and stores nothing", async () => {
    const { api } = await runningApi();
    const version4 = "9b2c1f0e-3d4a-4b5c-8d6e-7f8091a2b3c4";

    const response = await put(api, `/notes/${version4}`, {
      ...groceries,
      id: version4,
    });

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual({
      error: expect.stringMatching(invalidUuidAtId),
    });
    expect(await listed(api)).toStrictEqual([]);
  });

  it("refuses an uppercase ID", async () => {
    const { api } = await runningApi();
    const upper = noteId.toUpperCase();

    const response = await put(api, `/notes/${upper}`, {
      ...groceries,
      id: upper,
    });

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual({
      error: expect.stringContaining("IDs must be lowercase"),
    });
    expect(await listed(api)).toStrictEqual([]);
  });

  it("refuses a note whose body ID differs from the path", async () => {
    const { api } = await runningApi();

    const response = await put(api, `/notes/${otherId}`, groceries);

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual({
      error: "The note's ID does not match the ID in the path.",
    });
    expect(await listed(api)).toStrictEqual([]);
  });

  it("refuses a timestamp that would not read back the same", async () => {
    const { api } = await runningApi();

    const microseconds = await put(api, `/notes/${noteId}`, {
      ...groceries,
      createdAt: "2026-12-01T09:00:00.000001Z",
    });
    const offset = await put(api, `/notes/${noteId}`, {
      ...groceries,
      updatedAt: "2026-12-01T10:00:00.000+01:00",
    });

    expect(microseconds.status).toBe(badRequest);
    expect(offset.status).toBe(badRequest);
    expect(await listed(api)).toStrictEqual([]);
  });

  it("refuses a body that is not JSON with 400", async () => {
    const { api, logged } = await runningApi();

    const response = await api.request(`/notes/${noteId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: '{"id":',
    });

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual({
      error: "The body is not JSON.",
    });
    expect(logged).toStrictEqual([]);
  });

  it("finds no note for an unknown or malformed ID", async () => {
    const { api, logged } = await runningApi();
    await put(api, `/notes/${noteId}`, groceries);

    const unknown = await api.request(`/notes/${otherId}`);
    const malformed = await api.request("/notes/missing");

    expect(unknown.status).toBe(notFound);
    expect(await unknown.json()).toStrictEqual({ error: "No such note." });
    expect(malformed.status).toBe(notFound);
    expect(await malformed.json()).toStrictEqual({ error: "No such note." });
    expect(logged).toStrictEqual([]);
  });

  it("deleting an unknown or malformed ID is done", async () => {
    const { api, logged } = await runningApi();
    await put(api, `/notes/${noteId}`, groceries);

    const deleted = await api.request(`/notes/${noteId}`, { method: "DELETE" });
    const again = await api.request(`/notes/${noteId}`, { method: "DELETE" });
    const malformed = await api.request("/notes/missing", { method: "DELETE" });

    expect(deleted.status).toBe(noContent);
    expect(again.status).toBe(noContent);
    expect(malformed.status).toBe(noContent);
    expect(await listed(api)).toStrictEqual([]);
    expect(logged).toStrictEqual([]);
  });

  it("answers a failure with a plain message, and logs the cause", async () => {
    const { api, pool, logged } = await runningApi();
    await pool.end();

    const response = await api.request("/notes");

    expect(response.status).toBe(failed);
    expect(await response.json()).toStrictEqual({
      error: "Something went wrong.",
    });
    expect(logged).toStrictEqual([
      { message: "Request failed", cause: expect.any(Error) },
    ]);
  });
});
