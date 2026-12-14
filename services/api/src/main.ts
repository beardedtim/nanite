// Starts the API: reads the config, connects, migrates and serves. Importing it
// does nothing; `entry.ts` calls `start()` and later stops what it returns.
import { inspect } from "node:util";
import { type ServerType, serve } from "@hono/node-server";
import { createRemoteJWKSet } from "jose";
import { Pool } from "pg";
import { createApi } from "./api";
import { createJwtVerifier } from "./auth/verifyToken";
import { readConfig } from "./config";
import type { Log } from "./log";
import { migrate } from "./migrate";
import type { Assistant } from "./replies/routes";
import { sorenAt } from "./search/soren";

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

const log: Log = (message, cause) => {
  process.stderr.write(`${message}: ${inspect(cause)}\n`);
};

/** Sends each request to the Assistant service at `baseUrl`, keeping its path. */
function assistantAt(baseUrl: string): Assistant {
  return (request) => {
    const { pathname, search } = new URL(request.url);
    return fetch(
      new Request(new URL(`${pathname}${search}`, baseUrl), request),
    );
  };
}

function listen(
  fetch: ReturnType<typeof createApi>["fetch"],
  port: number,
): Promise<ServerType> {
  return new Promise((resolve, reject) => {
    const server = serve({ fetch, port }, (info) => {
      server.off("error", reject);
      say(`Listening on http://localhost:${info.port}`);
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
export interface Closable {
  /** Stops it and resolves once it has stopped; rejects if stopping failed. */
  readonly shutdown: () => Promise<void>;
}

/** What `start()` leaves running. */
export interface RunningApi {
  /** The HTTP server: stops accepting connections and waits for open ones to close. */
  readonly server: Closable;
  /** The Postgres pool: waits for running queries, then ends its connections. */
  readonly database: Closable;
}

/** Reads the config, connects, migrates and serves. Resolves once the server is listening. */
export async function start(): Promise<RunningApi> {
  const config = readConfig(process.env);
  // The pool connects on its first query. `pg` drops Postgres notices
  // ("schema_migrations already exists, skipping") unless asked for them.
  const pool = new Pool({ connectionString: config.databaseUrl });
  // `jose` fetches the issuer's key set on first use and caches it, so the API
  // starts even while Keycloak is down; `/v0` then answers 500 and logs why.
  const verifyToken = createJwtVerifier({
    issuer: config.oidcIssuer,
    audience: config.oidcAudience,
    keys: createRemoteJWKSet(
      new URL(`${config.oidcIssuer}/protocol/openid-connect/certs`),
    ),
  });

  const applied = await migrate(pool);
  say(
    applied.length === 0
      ? "No migration applied."
      : `Applied migrations: ${applied.join(", ")}.`,
  );

  const server = await listen(
    createApi({
      pool,
      log,
      verifyToken,
      assistant: assistantAt(config.assistantUrl),
      soren: sorenAt(config.sorenUrl),
    }).fetch,
    config.port,
  );
  return {
    server: { shutdown: () => close(server) },
    database: { shutdown: () => pool.end() },
  };
}
