import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pool, QueryResultRow } from "pg";

// Found from this file, not the working directory, so the service can start
// from anywhere.
const migrationsDirectory = join(import.meta.dirname, "..", "migrations");

interface Applied extends QueryResultRow {
  readonly name: string;
}

async function apply(pool: Pool, name: string): Promise<void> {
  const migration = await readFile(join(migrationsDirectory, name), "utf8");
  // A transaction needs every statement on one connection.
  const client = await pool.connect();
  try {
    await client.query("begin");
    // No parameters, so a file of several statements runs as one query.
    await client.query(migration);
    await client.query("insert into schema_migrations (name) values ($1)", [
      name,
    ]);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

/** Applies `names` one after another, in order, stopping at the first that fails. */
async function applyInOrder(
  pool: Pool,
  names: readonly string[],
): Promise<void> {
  const [name, ...rest] = names;
  if (name === undefined) {
    return;
  }
  await apply(pool, name);
  await applyInOrder(pool, rest);
}

/**
 * Applies every migration in `migrations/` that this database has not had
 * yet, in file-name order, each in its own transaction. Returns the names it
 * applied.
 */
export async function migrate(pool: Pool): Promise<readonly string[]> {
  await pool.query(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);
  const { rows } = await pool.query<Applied>(
    "select name from schema_migrations",
  );
  const done = new Set(rows.map((row) => row.name));
  const files = (await readdir(migrationsDirectory))
    .filter((file) => file.endsWith(".sql"))
    .toSorted();

  const pending = files.filter((file) => !done.has(file));
  await applyInOrder(pool, pending);
  return pending;
}
