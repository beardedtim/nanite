// The service's real process entry, `tsx src/entry.ts`, run as `pnpm start`
// runs it, against a test database. Every child reads a `.env` path that does
// not exist, or a temporary one the test writes, and gets only PATH and the
// variables given here, so a real `services/assistant/.env` or
// TOGETHER_API_KEY never reaches it.
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Pool } from "pg";
import { describe, expect, it, onTestFinished } from "vitest";
import {
  type Child,
  type Environment,
  linesOf,
  runNode,
  tsxCli,
} from "./child";
import { freshDatabaseUrl } from "./database";
import { fakeSoren } from "./library";
import { envelope, settled } from "./support";

const fakeLine =
  "Model: a fake that echoes (set TOGETHER_API_KEY in services/assistant/.env to use Together AI)";

const noLibraryLine =
  "Library: none (set SOREN_MCP_URL in services/assistant/.env to use Soren's library)";

/** A password in SOREN_MCP_URL, which the Library line never shows. */
const password = "not-for-the-log";

const dummyKey = "tgp_v1_dummy-key-only-in-the-env-file";

/** A `.env` path that does not exist. */
const noEnvFile = join(tmpdir(), `no-such-folder-${randomUUID()}`, ".env");

/** A port nothing is listening on, from the OS. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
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

function runEntry(environment: Environment): Child {
  return runNode([tsxCli, "src/entry.ts", "--dotenv", noEnvFile], environment);
}

/** Reads `response`'s body until it holds `text`. */
async function readUntilText(response: Response, text: string): Promise<void> {
  const reader = response.body
    ?.pipeThrough(new TextDecoderStream())
    .getReader();
  const readOn = async (read: string): Promise<void> => {
    if (read.includes(text)) {
      return;
    }
    const chunk = await reader?.read();
    if (chunk === undefined || chunk.done) {
      throw new Error(`The body ended without ${text}: ${read}`);
    }
    await readOn(read + chunk.value);
  };
  await readOn("");
}

function poolOn(url: string): Pool {
  const pool = new Pool({ connectionString: url });
  onTestFinished(async () => {
    await pool.end();
  });
  return pool;
}

describe("the service's entry", () => {
  it("with no key starts on the fake, serves a Reply on 127.0.0.1, and on SIGTERM stops and exits 0", async () => {
    const port = await freePort();
    const service = runEntry([
      ["DATABASE_URL", await freshDatabaseUrl()],
      ["PORT", String(port)],
    ]);
    const listening = `Listening on http://127.0.0.1:${port}`;
    await service.waitForLine(listening);

    const response = await fetch(`http://127.0.0.1:${port}/v0/replies`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(envelope("hello there")),
    });
    const lines = (await response.text()).trim().split("\n");

    expect(lines.at(0)).toBe('{"type":"started"}');
    expect(lines.at(-1)).toBe('{"type":"finished"}');
    service.signal("SIGTERM");
    expect(await service.exited).toBe(0);
    expect(linesOf(service.stdout())).toStrictEqual([
      fakeLine,
      noLibraryLine,
      "No migration applied.",
      listening,
      "Stopping: received SIGTERM.",
      "Stopped.",
    ]);
  });

  it("migrates an empty database at start", async () => {
    const port = await freePort();
    const url = await freshDatabaseUrl();
    const pool = poolOn(url);
    await pool.query(
      "drop table retired_replies, messages, conversations, schema_migrations",
    );
    const service = runEntry([
      ["DATABASE_URL", url],
      ["PORT", String(port)],
    ]);

    await service.waitForLine(`Listening on http://127.0.0.1:${port}`);

    expect(linesOf(service.stdout())).toStrictEqual([
      fakeLine,
      noLibraryLine,
      "Applied migrations: 0001_conversations.sql.",
      `Listening on http://127.0.0.1:${port}`,
    ]);
  });

  it("stores a Reply `stopped` when the client goes away mid-stream", async () => {
    const port = await freePort();
    const url = await freshDatabaseUrl();
    const service = runEntry([
      ["DATABASE_URL", url],
      ["PORT", String(port)],
    ]);
    await service.waitForLine(`Listening on http://127.0.0.1:${port}`);
    const request = envelope("one two three four five six seven eight");
    const stop = new AbortController();
    const response = await fetch(`http://127.0.0.1:${port}/v0/replies`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: stop.signal,
    });
    await readUntilText(response, '"textDelta"');

    stop.abort();

    const row = await settled(poolOn(url), request.replyId);
    expect(row.outcome).toStrictEqual({ state: "stopped" });
    expect(row.parts).toMatchObject([{ kind: "text" }]);
  });

  it("with a key only in the `.env` file it reads, starts on Together AI and never shows the key", async () => {
    const port = await freePort();
    // Nothing listens there, so the child never reaches the network.
    const closedPort = await freePort();
    const folder = await mkdtemp(join(tmpdir(), "assistant-env-"));
    onTestFinished(async () => {
      await rm(folder, { recursive: true, force: true });
    });
    const envFile = join(folder, ".env");
    await writeFile(
      envFile,
      `TOGETHER_API_KEY=${dummyKey}\nTOGETHER_BASE_URL=http://127.0.0.1:${closedPort}/v1\n`,
    );
    const service = runNode(
      [tsxCli, "src/entry.ts", "--dotenv", envFile],
      [
        ["DATABASE_URL", await freshDatabaseUrl()],
        ["PORT", String(port)],
      ],
    );
    const listening = `Listening on http://127.0.0.1:${port}`;
    await service.waitForLine(listening);

    const response = await fetch(`http://127.0.0.1:${port}/v0/replies`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(envelope("hello")),
    });
    const body = await response.text();
    service.signal("SIGTERM");
    await service.exited;

    expect(linesOf(service.stdout())).toStrictEqual([
      "Model: zai-org/GLM-5.3-Flash on Together AI",
      noLibraryLine,
      "No migration applied.",
      listening,
      "Stopping: received SIGTERM.",
      "Stopped.",
    ]);
    expect(body).toContain(
      '{"type":"failed","error":{"kind":"unavailable","detail":"Together AI could not be reached."}}',
    );
    expect(`${service.stdout()}${body}`).not.toContain(dummyKey);
  });

  it.each([
    ["set", (url: string) => url, (url: string) => `Library: Soren at ${url}`],
    ["empty", () => "", () => noLibraryLine],
    [
      "with a user name and password",
      (url: string) => url.replace("http://", `http://someone:${password}@`),
      (url: string) => `Library: Soren at ${url}`,
    ],
  ])(
    "with SOREN_MCP_URL %s, says which library it uses after the Model line, and a Reply finishes",
    async (_case, value, line) => {
      const port = await freePort();
      const soren = await fakeSoren();
      const service = runEntry([
        ["DATABASE_URL", await freshDatabaseUrl()],
        ["PORT", String(port)],
        ["SOREN_MCP_URL", value(soren.url)],
      ]);
      await service.waitForLine(`Listening on http://127.0.0.1:${port}`);

      const response = await fetch(`http://127.0.0.1:${port}/v0/replies`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(envelope("look up grace")),
      });
      const lines = (await response.text()).trim().split("\n");

      expect(linesOf(service.stdout()).slice(0, 2)).toStrictEqual([
        fakeLine,
        line(soren.url),
      ]);
      expect(lines.at(-1)).toBe('{"type":"finished"}');
      expect(service.stdout()).not.toContain(password);
    },
  );

  it("refuses to start with a SOREN_MCP_URL that is not an http URL, and says why", async () => {
    const service = runEntry([["SOREN_MCP_URL", "soren:8000"]]);

    expect(await service.exited).toBe(1);
    expect(service.stdout()).toBe("");
    expect(service.stderr()).toContain(
      "SOREN_MCP_URL must be an http or https URL.",
    );
  });

  it("refuses to start with a bad PORT, and says why", async () => {
    const service = runEntry([["PORT", "eighty"]]);

    expect(await service.exited).toBe(1);
    expect(service.stdout()).toBe("");
    expect(service.stderr()).toContain(
      "Failed to start: Error: The environment is not a valid config:",
    );
    expect(service.stderr()).toContain("PORT must be a port number (1–65535).");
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
  });
});
