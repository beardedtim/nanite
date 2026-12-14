// Helpers for the tests of the notes routes.
import type { Hono } from "hono";
import type { Pool } from "pg";
import { createApi } from "../src/api";
import { assistantNeverCalled } from "./assistant";
import { freshDatabase } from "./database";
import { sorenNeverCalled } from "./soren";
import { refuseEveryToken } from "./tokens";

/** A lowercase UUIDv7, as `PUT` requires. */
export const noteId = "019b0a3e-6f1c-7a2b-8c3d-4e5f60718293";
/** A note the API accepts. */
export const groceries = {
  id: noteId,
  title: "Groceries",
  body: "- milk",
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
};

export interface Logged {
  readonly message: string;
  readonly cause: unknown;
}

export interface Running {
  readonly api: Hono;
  readonly pool: Pool;
  readonly logged: Logged[];
}

/** The API on a fresh database, recording what it logs. */
export async function runningApi(): Promise<Running> {
  const pool = await freshDatabase();
  const logged: Logged[] = [];
  const api = createApi({
    pool,
    log: (message, cause) => {
      logged.push({ message, cause });
    },
    // The notes routes are public; a test that reached /v0 would get a 401.
    verifyToken: refuseEveryToken,
    assistant: assistantNeverCalled(),
    soren: sorenNeverCalled(),
  });
  return { api, pool, logged };
}

/** `PUT`s `body` as JSON. */
export async function put(
  api: Hono,
  path: string,
  body: unknown,
): Promise<Response> {
  return await api.request(path, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** The body of `GET /notes`. */
export async function listed(api: Hono): Promise<unknown> {
  const response = await api.request("/notes");
  return await response.json();
}
