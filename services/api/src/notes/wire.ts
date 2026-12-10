import { z } from "zod";
import type { StoredNote } from "./store";

// Postgres reads a UUID back in lowercase, so an uppercase ID would not come
// back as it was sent.
const noteId = z
  .uuid({ version: "v7" })
  .refine((id) => id === id.toLowerCase(), "IDs must be lowercase");

// Only the form `toISOString()` gives reads back exactly as it was sent: the
// column keeps milliseconds, in UTC. Postgres has no year 0.
const timestamp = z.iso
  .datetime({ precision: 3 })
  .refine(
    (time) => !time.startsWith("0000-"),
    "Postgres cannot store year 0000",
  );

const nul = "\u0000";
// With the `u` flag, a surrogate pair reads as one code point, so this matches
// only a lone surrogate.
const loneSurrogate = /\p{Cs}/u;

/** Why Postgres cannot store `text` as it was sent, if it cannot. */
function unstorable(text: string): string | undefined {
  if (text.includes(nul)) {
    return "Postgres cannot store a NUL character (U+0000)";
  }
  if (loneSurrogate.test(text)) {
    return "Text must be well-formed Unicode (it holds a lone surrogate)";
  }
  return undefined;
}

function keyProblem(key: string): string | undefined {
  if (key === "__proto__") {
    // Parsing would set the object's prototype instead of keeping the field.
    return "A field cannot be named __proto__";
  }
  const problem = unstorable(key);
  return problem === undefined ? undefined : `${problem} (in a field name)`;
}

function report(
  context: z.RefinementCtx,
  path: readonly PropertyKey[],
  problem: string | undefined,
): void {
  if (problem !== undefined) {
    context.addIssue({ code: "custom", message: problem, path: [...path] });
  }
}

function children(value: unknown): [string | number, unknown][] {
  if (Array.isArray(value)) {
    return [...value.entries()];
  }
  return typeof value === "object" && value !== null
    ? Object.entries(value)
    : [];
}

/**
 * Reports every string and field name, at any depth, that Postgres would
 * refuse or give back changed.
 */
function findUnstorable(
  value: unknown,
  path: readonly PropertyKey[],
  context: z.RefinementCtx,
): void {
  if (typeof value === "string") {
    report(context, path, unstorable(value));
  }
  for (const [key, item] of children(value)) {
    if (typeof key === "string") {
      report(context, [...path, key], keyProblem(key));
    }
    findUnstorable(item, [...path, key], context);
  }
}

/**
 * A note as `PUT /notes/:id` accepts it. Fields this version does not know
 * are kept, so a newer client loses nothing by talking to an older API.
 */
export const putNoteSchema = z
  .unknown()
  .superRefine((body, context) => {
    findUnstorable(body, [], context);
  })
  .pipe(
    z
      .object({
        id: noteId,
        title: z.string(),
        body: z.string(),
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .catchall(z.json()),
  );

export type PutNote = z.infer<typeof putNoteSchema>;

/**
 * An ID that may be looked up. Anything else finds nothing, and never
 * reaches SQL, where it would fail as a malformed `uuid`.
 */
export const lookupIdSchema = z.uuid();

/** A note as the API sends it. */
export type SentNote = Readonly<Record<string, unknown>>;

/** Splits a note into the columns the store knows and everything else. */
export function toStored(note: PutNote): StoredNote {
  const { id, title, body, createdAt, updatedAt, ...unknownFields } = note;
  return { id, title, body, createdAt, updatedAt, unknownFields };
}

/** Joins a stored note back together. A known field wins over an unknown one. */
export function toSent(note: StoredNote): SentNote {
  const { unknownFields, ...known } = note;
  return { ...unknownFields, ...known };
}
