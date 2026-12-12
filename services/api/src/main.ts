// Runs the API: reads the config, connects, migrates, and serves until it is
// told to stop.
import { inspect } from "node:util";
import { serve } from "@hono/node-server";
import { createRemoteJWKSet } from "jose";
import postgres from "postgres";
import { createApi, type Log } from "./api";
import { createJwtVerifier } from "./auth/verifyToken";
import { readConfig } from "./config";
import { migrate } from "./migrate";

const closeTimeoutSeconds = 5;

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

const log: Log = (message, cause) => {
  process.stderr.write(`${message}: ${inspect(cause)}\n`);
};

// Notices ("schema_migrations already exists, skipping") are not news.
function ignoreNotice(): void {
  // Nothing to report.
}

const config = readConfig(process.env);
const sql = postgres(config.databaseUrl, { onnotice: ignoreNotice });
// `jose` fetches the issuer's key set on first use and caches it, so the API
// starts even while Keycloak is down; `/v0` then answers 500 and logs why.
const verifyToken = createJwtVerifier({
  issuer: config.oidcIssuer,
  audience: config.oidcAudience,
  keys: createRemoteJWKSet(
    new URL(`${config.oidcIssuer}/protocol/openid-connect/certs`),
  ),
});

const applied = await migrate(sql);
say(
  applied.length === 0
    ? "No migration applied."
    : `Applied migrations: ${applied.join(", ")}.`,
);

const server = serve(
  { fetch: createApi({ sql, log, verifyToken }).fetch, port: config.port },
  (info) => {
    say(`Listening on http://localhost:${info.port}`);
  },
);

function stop(): void {
  say("Stopping.");
  server.close();
  sql.end({ timeout: closeTimeoutSeconds }).catch((cause: unknown) => {
    log("Closing the database connections failed", cause);
  });
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);
