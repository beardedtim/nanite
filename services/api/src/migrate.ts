import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Sql } from "postgres";

// Found from this file, not the working directory, so the service can start
// from anywhere.
const migrationsDirectory = join(import.meta.dirname, "..", "migrations");

interface Applied {
  readonly name: string;
}

async function apply(sql: Sql, name: string): Promise<void> {
  const migration = await readFile(join(migrationsDirectory, name), "utf8");
  await sql.begin(async (transaction) => {
    await transaction.unsafe(migration);
    await transaction`insert into schema_migrations (name) values (${name})`;
  });
}

/**
 * Applies every migration in `migrations/` that this database has not had
 * yet, in file-name order, each in its own transaction. Returns the names it
 * applied.
 */
export async function migrate(sql: Sql): Promise<readonly string[]> {
  await sql`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `;
  const rows = await sql<Applied[]>`select name from schema_migrations`;
  const done = new Set(rows.map((row) => row.name));
  const files = (await readdir(migrationsDirectory))
    .filter((file) => file.endsWith(".sql"))
    .toSorted();

  const applied: string[] = [];
  for (const name of files.filter((file) => !done.has(file))) {
    // biome-ignore lint/performance/noAwaitInLoops: migrations apply one after another, in order.
    await apply(sql, name);
    applied.push(name);
  }
  return applied;
}
