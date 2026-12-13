import { tmpdir } from "node:os";
import type { Pool } from "pg";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { migrate } from "../src/migrate";
import { emptyDatabase } from "./database";

async function hasNotesTable(pool: Pool): Promise<boolean> {
  const {
    rows: [row],
  } = await pool.query<{ exists: boolean }>(
    "select to_regclass('public.notes') is not null as exists",
  );
  return row?.exists === true;
}

describe("migrate", () => {
  it("applies every migration to an empty database", async () => {
    const pool = await emptyDatabase();

    await migrate(pool);

    expect(await hasNotesTable(pool)).toBe(true);
  });

  it("applies nothing the second time", async () => {
    const pool = await emptyDatabase();
    await migrate(pool);

    const applied = await migrate(pool);

    expect(applied).toStrictEqual([]);
    expect(await hasNotesTable(pool)).toBe(true);
  });

  it("finds its migrations from any working directory", async () => {
    const pool = await emptyDatabase();
    const workingDirectory = process.cwd();
    onTestFinished(() => {
      process.chdir(workingDirectory);
    });
    process.chdir(tmpdir());
    // Load migrate afresh, so anything it reads from the working directory at
    // import sees the new one.
    vi.resetModules();
    const fresh = await import("../src/migrate");

    await fresh.migrate(pool);

    expect(await hasNotesTable(pool)).toBe(true);
  });
});
