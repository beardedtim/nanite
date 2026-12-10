import { tmpdir } from "node:os";
import type { Sql } from "postgres";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { migrate } from "../src/migrate";
import { emptyDatabase } from "./database";

async function hasNotesTable(sql: Sql): Promise<boolean> {
  const [row] = await sql<{ exists: boolean }[]>`
    select to_regclass('public.notes') is not null as exists
  `;
  return row?.exists === true;
}

describe("migrate", () => {
  it("applies every migration to an empty database", async () => {
    const sql = await emptyDatabase();

    await migrate(sql);

    expect(await hasNotesTable(sql)).toBe(true);
  });

  it("applies nothing the second time", async () => {
    const sql = await emptyDatabase();
    await migrate(sql);

    const applied = await migrate(sql);

    expect(applied).toStrictEqual([]);
    expect(await hasNotesTable(sql)).toBe(true);
  });

  it("finds its migrations from any working directory", async () => {
    const sql = await emptyDatabase();
    const workingDirectory = process.cwd();
    onTestFinished(() => {
      process.chdir(workingDirectory);
    });
    process.chdir(tmpdir());
    // Load migrate afresh, so anything it reads from the working directory at
    // import sees the new one.
    vi.resetModules();
    const fresh = await import("../src/migrate");

    await fresh.migrate(sql);

    expect(await hasNotesTable(sql)).toBe(true);
  });
});
