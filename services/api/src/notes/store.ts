import type { Sql } from "postgres";

interface NoteRow extends Omit<StoredNote, "createdAt" | "updatedAt"> {
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

function fromRow(row: NoteRow): StoredNote {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** What a `jsonb` column holds. */
export type Json =
  | string
  | number
  | boolean
  | null
  | readonly Json[]
  | { readonly [key: string]: Json };

/** A note as the `notes` table holds it. */
export interface StoredNote {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  /** As `toISOString()` gives it. */
  readonly createdAt: string;
  readonly updatedAt: string;
  /** Fields this version of the API does not know. */
  readonly unknownFields: { readonly [field: string]: Json };
}

/** Every note, in no particular order. */
export async function listNotes(sql: Sql): Promise<StoredNote[]> {
  const rows = await sql<NoteRow[]>`
    select id, title, body,
      created_at as "createdAt", updated_at as "updatedAt",
      unknown_fields as "unknownFields"
    from notes
  `;
  return rows.map(fromRow);
}

/** The note with this ID, if there is one. `id` must be a UUID. */
export async function getNote(
  sql: Sql,
  id: string,
): Promise<StoredNote | undefined> {
  const [row] = await sql<NoteRow[]>`
    select id, title, body,
      created_at as "createdAt", updated_at as "updatedAt",
      unknown_fields as "unknownFields"
    from notes
    where id = ${id}
  `;
  return row === undefined ? undefined : fromRow(row);
}

/** Saves the note, replacing any note with the same ID. */
export async function upsertNote(sql: Sql, note: StoredNote): Promise<void> {
  await sql`
    insert into notes (id, title, body, created_at, updated_at, unknown_fields)
    values (
      ${note.id}, ${note.title}, ${note.body},
      ${note.createdAt}, ${note.updatedAt}, ${sql.json(note.unknownFields)}
    )
    on conflict (id) do update set
      title = excluded.title,
      body = excluded.body,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at,
      unknown_fields = excluded.unknown_fields
  `;
}

/** Deletes the note with this ID. A missing note is not an error. */
export async function deleteNote(sql: Sql, id: string): Promise<void> {
  await sql`delete from notes where id = ${id}`;
}
