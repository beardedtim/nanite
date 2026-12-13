import type { Pool, QueryResultRow } from "pg";

interface NoteRow
  extends Omit<StoredNote, "createdAt" | "updatedAt">, QueryResultRow {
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
type Json =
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
export async function listNotes(pool: Pool): Promise<StoredNote[]> {
  const { rows } = await pool.query<NoteRow>(`
    select id, title, body,
      created_at as "createdAt", updated_at as "updatedAt",
      unknown_fields as "unknownFields"
    from notes
  `);
  return rows.map(fromRow);
}

/** The note with this ID, if there is one. `id` must be a UUID. */
export async function getNote(
  pool: Pool,
  id: string,
): Promise<StoredNote | undefined> {
  const {
    rows: [row],
  } = await pool.query<NoteRow>(
    `
    select id, title, body,
      created_at as "createdAt", updated_at as "updatedAt",
      unknown_fields as "unknownFields"
    from notes
    where id = $1
  `,
    [id],
  );
  return row === undefined ? undefined : fromRow(row);
}

/** Saves the note, replacing any note with the same ID. */
export async function upsertNote(pool: Pool, note: StoredNote): Promise<void> {
  await pool.query(
    `
    insert into notes (id, title, body, created_at, updated_at, unknown_fields)
    values ($1, $2, $3, $4, $5, $6)
    on conflict (id) do update set
      title = excluded.title,
      body = excluded.body,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at,
      unknown_fields = excluded.unknown_fields
  `,
    [
      note.id,
      note.title,
      note.body,
      note.createdAt,
      note.updatedAt,
      // `pg` would send an array as a Postgres array, so the JSON is written here.
      JSON.stringify(note.unknownFields),
    ],
  );
}

/** Deletes the note with this ID. A missing note is not an error. */
export async function deleteNote(pool: Pool, id: string): Promise<void> {
  await pool.query("delete from notes where id = $1", [id]);
}
