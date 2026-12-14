import { randomUUID } from "node:crypto";
import { Client, escapeIdentifier, Pool } from "pg";
import { inject, onTestFinished } from "vitest";

/** Creates a database on the test server, from `template` if given; returns its URL. */
async function createDatabase(template: string | undefined): Promise<string> {
  const serverUrl = inject("databaseUrl");
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const fromTemplate =
    template === undefined ? "" : ` template ${escapeIdentifier(template)}`;
  await onServer(
    serverUrl,
    `create database ${escapeIdentifier(name)}${fromTemplate}`,
  );
  return databaseUrl(serverUrl, name);
}

async function newDatabase(template: string | undefined): Promise<Pool> {
  const pool = new Pool({
    connectionString: await createDatabase(template),
  });
  // An open pool keeps its sockets referenced, which would keep the worker
  // alive.
  onTestFinished(async () => {
    // A test may have ended the pool itself, and `end` refuses a second call.
    if (!pool.ended) {
      await pool.end();
    }
  });
  return pool;
}

/** Migrated once per run by `globalSetup.ts`; every test copies it. */
export const templateDatabase = "template_assistant";

/** Runs `statement` on its own connection to the database at `url`. */
export async function onServer(url: string, statement: string): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}

/** The URL of `database` on the server at `serverUrl`. */
export function databaseUrl(serverUrl: string, database: string): string {
  const url = new URL(serverUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

/** A new database with every migration applied, closed when the test ends. */
export async function freshDatabase(): Promise<Pool> {
  return await newDatabase(templateDatabase);
}

/** A new database with no migration applied, closed when the test ends. */
export async function emptyDatabase(): Promise<Pool> {
  return await newDatabase(undefined);
}

/**
 * The URL of a new database with every migration applied, for a test that
 * runs the service in its own process. Nothing is left open.
 */
export async function freshDatabaseUrl(): Promise<string> {
  return await createDatabase(templateDatabase);
}
