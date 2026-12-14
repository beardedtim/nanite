import { tmpdir } from "node:os";
import type { Pool } from "pg";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { migrate } from "../src/migrate";
import { emptyDatabase } from "./database";

async function tables(pool: Pool): Promise<string[]> {
  const { rows } = await pool.query<{ name: string }>(
    `select table_name as name from information_schema.tables
     where table_schema = 'public' and table_type = 'BASE TABLE'
     order by table_name`,
  );
  return rows.map((row) => row.name);
}

const expectedTables = [
  "conversations",
  "messages",
  "retired_replies",
  "schema_migrations",
];

describe("migrate", () => {
  it("creates conversations, messages and retired_replies in an empty database", async () => {
    const pool = await emptyDatabase();

    const applied = await migrate(pool);

    expect(applied).toStrictEqual(["0001_conversations.sql"]);
    expect(await tables(pool)).toStrictEqual(expectedTables);
  });

  it("applies nothing the second time", async () => {
    const pool = await emptyDatabase();
    await migrate(pool);

    expect(await migrate(pool)).toStrictEqual([]);
    expect(await tables(pool)).toStrictEqual(expectedTables);
  });

  it("finds its migrations from any working directory", async () => {
    const pool = await emptyDatabase();
    const workingDirectory = process.cwd();
    onTestFinished(() => {
      process.chdir(workingDirectory);
    });
    process.chdir(tmpdir());
    vi.resetModules();
    const fresh = await import("../src/migrate");

    await fresh.migrate(pool);

    expect(await tables(pool)).toStrictEqual(expectedTables);
  });
});
