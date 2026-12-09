import type { Note } from "@nanite/use-cases";
import { z } from "zod";

/**
 * A note as repositories store it. Adapters may not import the domain's
 * schema, so they own this one. `satisfies` fails tsc if `Note` gains a field
 * this schema does not check; it cannot catch a field the schema requires
 * that `Note` lacks, so writers type what they store as the schema's input.
 *
 * Loose: fields this version does not know (written by a newer version) are
 * kept on read and on save, so a note read and saved back does not lose them.
 */
export const storedNoteSchema = z.looseObject({
  id: z.string().min(1),
  title: z.string(),
  body: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<Note>;

/**
 * Checks a note before it is stored, so a bad note is refused at `save`
 * instead of breaking every later read. Returns a copy.
 */
export function noteToStore(note: Note): Note {
  const parsed = storedNoteSchema.safeParse(note);
  if (!parsed.success) {
    throw new Error(
      `Note "${note.id}" cannot be saved:\n${z.prettifyError(parsed.error)}`,
      { cause: parsed.error },
    );
  }
  return parsed.data;
}
