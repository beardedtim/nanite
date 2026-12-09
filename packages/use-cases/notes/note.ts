import { z } from "zod";

const untitled = "Untitled";

/**
 * A note as the domain sees it. `Note` is inferred from this schema so the
 * two cannot drift. Timestamps are UTC ISO 8601 strings, so a note is plain
 * JSON and can be stored or sent without conversion. `body` is Markdown; the
 * domain does not know which editor produced it.
 */
export const noteSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    body: z.string(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .readonly();

export type Note = z.infer<typeof noteSchema>;

/** The title to show for a note; blank titles read as "Untitled". */
export function displayTitle(note: Note): string {
  const title = note.title.trim();
  return title === "" ? untitled : title;
}

/** When the note was last edited, in milliseconds since the epoch. */
export function updatedAtTime(note: Note): number {
  return Date.parse(note.updatedAt);
}

/**
 * Most recently edited first. The sort is stable, so notes edited at the
 * same instant keep their order.
 */
export function sortByUpdatedNewestFirst(
  notes: readonly Note[],
): readonly Note[] {
  return notes.toSorted((a, b) => updatedAtTime(b) - updatedAtTime(a));
}
