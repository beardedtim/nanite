import { randomUUID } from "node:crypto";
import { Client, escapeIdentifier, Pool } from "pg";
import { inject, onTestFinished } from "vitest";

// A copy of services/api/test/database.ts, keeping only what the contract
// test needs.

/** Migrated once per run by `globalSetup.ts`; every test copies it. */
export const templateDatabase = "template_nanite";

/** The Assistant service's template, migrated and copied the same way. */
export const assistantTemplateDatabase = "template_assistant";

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

/**
 * A new database copied from `template` (by default the API's), with every
 * migration applied, closed when the test ends.
 */
export async function freshDatabase(
  template: string = templateDatabase,
): Promise<Pool> {
  const serverUrl = inject("databaseUrl");
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  await onServer(
    serverUrl,
    `create database ${escapeIdentifier(name)} template ${escapeIdentifier(template)}`,
  );
  const pool = new Pool({ connectionString: databaseUrl(serverUrl, name) });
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
