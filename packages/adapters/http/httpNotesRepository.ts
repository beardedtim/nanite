import type { Note, NotesRepository } from "@nanite/use-cases";
import { z } from "zod";
import { noteToStore, storedNoteSchema } from "../shared/storedNote";

const badRequest = 400;
const notFound = 404;

const trailingSlashes = /\/+$/u;

// URL parsing drops these path segments, even percent-encoded (`%2E`), so no
// request can name a note with such an ID. No note has one: the API takes
// only UUIDs.
const dotSegments: ReadonlySet<string> = new Set([".", ".."]);

// Every error the API sends is `{ "error": string }`.
const errorBodySchema = z.object({ error: z.string() });
const notesSchema = z.array(storedNoteSchema);

// The API's `error` text, or the status text when the body is not one.
async function errorText(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  const parsed = errorBodySchema.safeParse(body);
  return parsed.success ? parsed.data.error : response.statusText;
}

async function unexpected(
  method: string,
  path: string,
  response: Response,
): Promise<Error> {
  return new Error(
    `${method} ${path} failed with ${response.status}: ${await errorText(response)}`,
  );
}

// What the API sent, checked: adapters own the schemas for what they read.
async function read<Schema extends z.ZodType>(
  schema: Schema,
  path: string,
  response: Response,
): Promise<z.output<Schema>> {
  const cannotRead = `GET ${path} sent what this app cannot read as notes`;
  let body: unknown;
  try {
    body = await response.json();
  } catch (cause) {
    throw new Error(`${cannotRead}: the body is not JSON.`, { cause });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new Error(`${cannotRead}:\n${z.prettifyError(parsed.error)}`, {
      cause: parsed.error,
    });
  }
  return parsed.data;
}

export interface HttpNotesOptions {
  /** Where the API is served, e.g. "/api" or "http://localhost:8787". */
  readonly baseUrl: string;
  /** Defaults to the global `fetch`; tests route it into the API in-process. */
  readonly fetch?: typeof fetch;
}

/**
 * Notes kept by the API service (`services/api`):
 *
 * - `list` is `GET /notes`, and `get` is `GET /notes/:id`; a 404 resolves
 *   `undefined`. What comes back is checked against the stored-note schema.
 * - `save` checks the note as every adapter does, then sends
 *   `PUT /notes/:id`. A 400 rejects with `Note "<id>" cannot be saved:` and
 *   the API's reason.
 * - `delete` is `DELETE /notes/:id`.
 * - The IDs `.` and `..` cannot go into a path: `get` finds nothing and
 *   `delete` is done without a request, and `save` refuses them.
 * - Any other status rejects with the status and the API's `error` text, and
 *   a failed request rejects as `fetch` does.
 */
export function createHttpNotesRepository({
  baseUrl,
  fetch: send = fetch,
}: HttpNotesOptions): NotesRepository {
  const root = baseUrl.replace(trailingSlashes, "");

  function notePath(id: string): string {
    return `/notes/${encodeURIComponent(id)}`;
  }

  async function request(
    method: string,
    path: string,
    body?: Note,
  ): Promise<Response> {
    return await send(
      `${root}${path}`,
      body === undefined
        ? { method }
        : {
            method,
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          },
    );
  }

  return {
    list: async () => {
      const path = "/notes";
      const response = await request("GET", path);
      if (!response.ok) {
        throw await unexpected("GET", path, response);
      }
      return await read(notesSchema, path, response);
    },
    get: async (id) => {
      if (dotSegments.has(id)) {
        return;
      }
      const path = notePath(id);
      const response = await request("GET", path);
      if (response.status === notFound) {
        return;
      }
      if (!response.ok) {
        throw await unexpected("GET", path, response);
      }
      return await read(storedNoteSchema, path, response);
    },
    save: async (note) => {
      // Refused here, before any request: an empty ID would become `PUT /notes/`.
      const valid = noteToStore(note);
      if (dotSegments.has(valid.id)) {
        throw new Error(
          `Note "${valid.id}" cannot be saved:\n✖ An ID cannot be "." or "..": it cannot go into a URL path.`,
        );
      }
      const path = notePath(valid.id);
      const response = await request("PUT", path, valid);
      if (response.status === badRequest) {
        throw new Error(
          `Note "${valid.id}" cannot be saved:\n${await errorText(response)}`,
        );
      }
      if (!response.ok) {
        throw await unexpected("PUT", path, response);
      }
    },
    delete: async (id) => {
      if (dotSegments.has(id)) {
        return;
      }
      const path = notePath(id);
      const response = await request("DELETE", path);
      if (!response.ok) {
        throw await unexpected("DELETE", path, response);
      }
    },
  };
}
