// Starts the Assistant service: reads the config, picks the Model, connects,
// migrates and serves on 127.0.0.1. Importing it does nothing; `entry.ts`
// calls `start()` and later stops what it returns.
import { join } from "node:path";
import { inspect } from "node:util";
import { type ServerType, serve } from "@hono/node-server";
import { Pool } from "pg";
import { createAssistant } from "./assistant";
import { type Config, readConfig, withEnvFile } from "./config";
import { sorenLibrary } from "./library/library";
import type { Log } from "./loop";
import { migrate } from "./migrate";
import { createFakeModel } from "./model/fakeModel";
import type { Model } from "./model/model";
import { createTogetherModel } from "./model/togetherModel";

// Only this machine can reach the service: it trusts the User ID it is sent
// (the API sets it from a verified token).
const hostname = "127.0.0.1";

// Found from this file, not the working directory, so the service can start
// from anywhere.
const defaultEnvFile = join(import.meta.dirname, "..", ".env");

/** `url` with any user name and password taken out, for printing. */
function withoutUserinfo(url: string): string {
  const shown = new URL(url);
  if (shown.username === "" && shown.password === "") {
    return url;
  }
  shown.username = "";
  shown.password = "";
  return shown.toString();
}

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

const log: Log = (message, cause) => {
  process.stderr.write(`${message}: ${inspect(cause)}\n`);
};

/**
 * The one place the Model is chosen: Together AI when `TOGETHER_API_KEY` is
 * set, and the fake, which needs no network, when it is unset or empty.
 */
function chooseModel(config: Config): Model {
  return config.togetherApiKey === undefined
    ? createFakeModel()
    : createTogetherModel({
        apiKey: config.togetherApiKey,
        baseUrl: config.togetherBaseUrl,
        model: config.model,
        log,
      });
}

function listen(
  fetch: ReturnType<typeof createAssistant>["fetch"],
  port: number,
): Promise<ServerType> {
  return new Promise((resolve, reject) => {
    const server = serve({ fetch, port, hostname }, (info) => {
      server.off("error", reject);
      say(`Listening on http://${hostname}:${info.port}`);
      resolve(server);
    });
    server.once("error", reject);
  });
}

function close(server: ServerType): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error === undefined) {
        resolve();
      } else {
        reject(error);
      }
    });
  });
}

/** Something running that can be stopped. */
interface Closable {
  /** Stops it and resolves once it has stopped; rejects if stopping failed. */
  readonly shutdown: () => Promise<void>;
}

/** What `start()` leaves running. */
export interface RunningAssistant {
  /** The HTTP server: stops accepting connections and waits for open ones to close. */
  readonly server: Closable;
  /** The Postgres pool: waits for running queries, then ends its connections. */
  readonly database: Closable;
}

export interface StartOptions {
  /** The `.env` file to read. Default `services/assistant/.env`; a missing file is skipped. */
  readonly envFile?: string;
}

/** Reads the config, connects, migrates and serves. Resolves once the server is listening. */
export async function start(
  options: StartOptions = {},
): Promise<RunningAssistant> {
  const config = readConfig(
    await withEnvFile(options.envFile ?? defaultEnvFile, process.env),
  );
  const model = chooseModel(config);
  // `describe` never holds the key.
  say(`Model: ${model.describe}`);
  const library =
    config.sorenMcpUrl === undefined
      ? undefined
      : sorenLibrary({ url: config.sorenMcpUrl, log });
  say(
    config.sorenMcpUrl === undefined
      ? "Library: none (set SOREN_MCP_URL in services/assistant/.env to use Soren's library)"
      : `Library: Soren at ${withoutUserinfo(config.sorenMcpUrl)}`,
  );

  // The pool connects on its first query.
  const pool = new Pool({ connectionString: config.databaseUrl });
  const applied = await migrate(pool);
  say(
    applied.length === 0
      ? "No migration applied."
      : `Applied migrations: ${applied.join(", ")}.`,
  );

  const server = await listen(
    createAssistant({ pool, model, library, log }).fetch,
    config.port,
  );
  return {
    server: { shutdown: () => close(server) },
    database: { shutdown: () => pool.end() },
  };
}
