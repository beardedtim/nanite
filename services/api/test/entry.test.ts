// The API's real process entry, `tsx src/entry.ts`, run as `pnpm start` runs
// it, against a fresh test database. Asserts on what the process does: its
// exit code, its output, and what it serves.
import { createServer, type Server } from "node:net";
import { describe, expect, it } from "vitest";
import {
  type Child,
  type Environment,
  linesOf,
  runNode,
  tsxCli,
} from "./child";
import { freshDatabaseUrl } from "./database";

const ok = 200;

/** A port nothing is listening on, from the OS. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, () => {
      const address = probe.address();
      probe.close(() => {
        if (address === null || typeof address === "string") {
          reject(new Error("The probe server has no port."));
        } else {
          resolve(address.port);
        }
      });
    });
  });
}

/** Holds `port` until the test ends. */
function occupy(port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    const holder = createServer();
    holder.once("error", reject);
    holder.listen(port, () => {
      resolve(holder);
    });
  });
}

/** Starts `tsx src/entry.ts` on a fresh database and `port`, plus `extra` settings. */
async function runEntry(port: number, extra: Environment = []): Promise<Child> {
  return runNode(
    [tsxCli, "src/entry.ts"],
    [
      ["DATABASE_URL", await freshDatabaseUrl()],
      ["PORT", String(port)],
      ...extra,
    ],
  );
}

async function getNotesStatus(port: number): Promise<number> {
  const response = await fetch(`http://localhost:${port}/notes`);
  await response.body?.cancel();
  return response.status;
}

describe("the API's entry", () => {
  it("serves, and on SIGTERM stops in order and exits 0", async () => {
    const port = await freePort();
    const api = await runEntry(port);
    await api.waitForLine(`Listening on http://localhost:${port}`);
    expect(await getNotesStatus(port)).toBe(ok);

    api.signal("SIGTERM");
    expect(await api.exited).toBe(0);
    expect(linesOf(api.stdout())).toEqual([
      "No migration applied.",
      `Listening on http://localhost:${port}`,
      "Stopping: received SIGTERM.",
      "Stopped.",
    ]);
    expect(api.stderr()).toBe("");
  });

  it("with OTEL_ENABLED=true loads telemetry and still serves", async () => {
    const port = await freePort();
    const api = await runEntry(port, [["OTEL_ENABLED", "true"]]);
    await api.waitForLine(`Listening on http://localhost:${port}`);
    expect(await getNotesStatus(port)).toBe(ok);

    api.signal("SIGTERM");
    expect(await api.exited).toBe(0);
    expect(api.stderr()).toBe("");
  });

  it("refuses to start with an invalid OTEL_ENABLED", async () => {
    const api = await runEntry(await freePort(), [["OTEL_ENABLED", "maybe"]]);
    expect(await api.exited).toBe(1);
    expect(api.stdout()).toBe("");
    expect(api.stderr()).toContain(
      "Failed to start: Error: The environment is not a valid config:",
    );
    expect(api.stderr()).toContain("OTEL_ENABLED must be true or false.");
  });

  it("fails to start, with exit 1, when its port is taken", async () => {
    const port = await freePort();
    const holder = await occupy(port);
    try {
      const api = await runEntry(port);
      expect(await api.exited).toBe(1);
      expect(api.stdout()).toBe("No migration applied.\n");
      expect(api.stderr()).toContain(
        "Failed to start: Error: listen EADDRINUSE",
      );
    } finally {
      holder.close();
    }
  });
});

describe("main.ts", () => {
  it("does nothing when imported", async () => {
    const importer = runNode(
      [
        "--import",
        "tsx",
        "--input-type=module",
        "--eval",
        'await import("./src/main.ts");',
      ],
      [["DATABASE_URL", "not-a-url"]],
    );
    expect(await importer.exited).toBe(0);
    expect(importer.stdout()).toBe("");
    expect(importer.stderr()).toBe("");
  });
});
