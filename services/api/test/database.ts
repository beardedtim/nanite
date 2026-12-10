import { randomUUID } from "node:crypto";
import postgres, { type Sql } from "postgres";
import { inject, onTestFinished } from "vitest";

async function newDatabase(template: string | undefined): Promise<Sql> {
  const serverUrl = inject("databaseUrl");
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const server = postgres(serverUrl, { onnotice: ignoreNotice });
  try {
    await (template === undefined
      ? server`create database ${server(name)}`
      : server`create database ${server(name)} template ${server(template)}`);
  } finally {
    await server.end();
  }
  const sql = postgres(databaseUrl(serverUrl, name), {
    onnotice: ignoreNotice,
  });
  // postgres.js keeps its sockets referenced, so an open pool would keep the
  // worker alive.
  onTestFinished(async () => {
    await sql.end();
  });
  return sql;
}

/** Migrated once per run by `globalSetup.ts`; every test copies it. */
export const templateDatabase = "template_nanite";

/** Postgres notices ("already exists, skipping") are not test output. */
export function ignoreNotice(): void {
  // Nothing to do.
}

/** The URL of `database` on the server at `serverUrl`. */
export function databaseUrl(serverUrl: string, database: string): string {
  const url = new URL(serverUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

/** A new database with every migration applied, closed when the test ends. */
export async function freshDatabase(): Promise<Sql> {
  return await newDatabase(templateDatabase);
}

/** A new database with no migration applied, closed when the test ends. */
export async function emptyDatabase(): Promise<Sql> {
  return await newDatabase(undefined);
}
