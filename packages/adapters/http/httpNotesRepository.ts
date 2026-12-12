import { err, ok, type Result } from "@nanite/lib";
import type {
  Note,
  NotesRepository,
  NotesStorageError,
} from "@nanite/use-cases";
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

function describe(cause: unknown): string {
  return cause instanceof Error
    ? `${cause.name}: ${cause.message}`
    : String(cause);
}

type Outcome<T> = Result<T, NotesStorageError>;

async function unexpected(
  method: string,
  path: string,
  response: Response,
): Promise<Outcome<never>> {
  return err({
    kind: "unavailable",
    detail: `${method} ${path} failed with ${response.status}: ${await errorText(response)}`,
  });
}

// What the API sent, checked: adapters own the schemas for what they read.
async function read<Schema extends z.ZodType>(
  schema: Schema,
  path: string,
  response: Response,
): Promise<Outcome<z.output<Schema>>> {
  const cannotRead = `GET ${path} sent what this app cannot read as notes`;
  let text: string;
  try {
    text = await response.text();
  } catch (cause) {
    return err({
      kind: "unavailable",
      detail: `GET ${path} could not be read: ${describe(cause)}`,
    });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return err({
      kind: "unreadable",
      detail: `${cannotRead}: the body is not JSON.`,
    });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return err({
      kind: "unreadable",
      detail: `${cannotRead}:\n${z.prettifyError(parsed.error)}`,
    });
  }
  return ok(parsed.data);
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
 * - `list` is `GET /notes`, and `get` is `GET /notes/:id`; a 404 is
 *   `ok(undefined)`. What comes back is checked against the stored-note
 *   schema, and a body that fails it is an `unreadable` err.
 * - `save` checks the note as every adapter does, then sends
 *   `PUT /notes/:id`. A note that fails the check, or a 400, is a `rejected`
 *   err with the reason (the API's, for a 400).
 * - `delete` is `DELETE /notes/:id`.
 * - The IDs `.` and `..` cannot go into a path: `get` finds nothing and
 *   `delete` is `ok()` without a request, and `save` is `rejected`.
 * - Any other status is an `unavailable` err with the status and the API's
 *   `error` text, and so is a request `fetch` cannot send.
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
  ): Promise<Outcome<Response>> {
    // Built before the `try`: only `send` failing is an outage, and a note
    // JSON cannot hold is a bug.
    const init: RequestInit =
      body === undefined
        ? { method }
        : {
            method,
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          };
    try {
      return ok(await send(`${root}${path}`, init));
    } catch (cause) {
      return err({
        kind: "unavailable",
        detail: `${method} ${path} could not be sent: ${describe(cause)}`,
      });
    }
  }

  return {
    list: async () => {
      const path = "/notes";
      const sent = await request("GET", path);
      if (!sent.ok) {
        return sent;
      }
      if (!sent.value.ok) {
        return await unexpected("GET", path, sent.value);
      }
      return await read(notesSchema, path, sent.value);
    },
    get: async (id) => {
      if (dotSegments.has(id)) {
        return ok(undefined);
      }
      const path = notePath(id);
      const sent = await request("GET", path);
      if (!sent.ok) {
        return sent;
      }
      if (sent.value.status === notFound) {
        return ok(undefined);
      }
      if (!sent.value.ok) {
        return await unexpected("GET", path, sent.value);
      }
      return await read(storedNoteSchema, path, sent.value);
    },
    save: async (note) => {
      // Refused here, before any request: an empty ID would become `PUT /notes/`.
      const valid = noteToStore(note);
      if (!valid.ok) {
        return valid;
      }
      const { id } = valid.value;
      if (dotSegments.has(id)) {
        return err({
          kind: "rejected",
          reason:
            '✖ An ID cannot be "." or "..": it cannot go into a URL path.',
        });
      }
      const path = notePath(id);
      const sent = await request("PUT", path, valid.value);
      if (!sent.ok) {
        return sent;
      }
      if (sent.value.status === badRequest) {
        return err({
          kind: "rejected",
          reason: await errorText(sent.value),
        });
      }
      if (!sent.value.ok) {
        return await unexpected("PUT", path, sent.value);
      }
      return ok();
    },
    delete: async (id) => {
      if (dotSegments.has(id)) {
        return ok();
      }
      const path = notePath(id);
      const sent = await request("DELETE", path);
      if (!sent.ok) {
        return sent;
      }
      if (!sent.value.ok) {
        return await unexpected("DELETE", path, sent.value);
      }
      return ok();
    },
  };
}
