import { randomUUID } from "node:crypto";
import postgres, { type Sql } from "postgres";
import { inject, onTestFinished } from "vitest";

/** Creates a database on the test server, from `template` if given; returns its URL. */
async function createDatabase(template: string | undefined): Promise<string> {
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
  return databaseUrl(serverUrl, name);
}

async function newDatabase(template: string | undefined): Promise<Sql> {
  const sql = postgres(await createDatabase(template), {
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

/**
 * The URL of a new database with every migration applied, for a test that
 * runs the API in its own process. Nothing is left open.
 */
export async function freshDatabaseUrl(): Promise<string> {
  return await createDatabase(templateDatabase);
}
