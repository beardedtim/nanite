import { z } from "zod";

// The defaults match `compose.yaml`, so `pnpm dev:api` needs no environment.
// biome-ignore lint/security/noSecrets: the local dev database's password, as compose.yaml sets it.
const defaultDatabaseUrl = "postgres://postgres:postgres@localhost:9999/nanite";
const defaultPort = 8787;
// The realm in `compose.yaml`'s Keycloak, and the audience its tokens carry.
const defaultOidcIssuer = "http://localhost:8180/realms/nanite";
const defaultOidcAudience = "nanite-api";
// Where the Assistant service binds in development.
const defaultAssistantUrl = "http://127.0.0.1:8788";
// Where Soren's API binds (`task api` in its own repo).
const defaultSorenUrl = "http://127.0.0.1:9900";
const highestPort = 65_535;

const portError = `PORT must be a port number (1–${highestPort}).`;

const configSchema = z.object({
  databaseUrl: z
    .url({ error: "DATABASE_URL must be a URL." })
    .default(defaultDatabaseUrl),
  port: z.coerce
    .number({ error: portError })
    .int({ error: portError })
    .min(1, { error: portError })
    .max(highestPort, { error: portError })
    .default(defaultPort),
  oidcIssuer: z
    .url({ error: "OIDC_ISSUER must be a URL." })
    .default(defaultOidcIssuer),
  oidcAudience: z
    .string({ error: "OIDC_AUDIENCE must be text." })
    .min(1, { error: "OIDC_AUDIENCE must not be empty." })
    .default(defaultOidcAudience),
  assistantUrl: z
    .url({ error: "ASSISTANT_URL must be a URL." })
    .default(defaultAssistantUrl),
  sorenUrl: z
    .url({ error: "SOREN_URL must be a URL." })
    .default(defaultSorenUrl),
  // `true`/`false`, `1`/`0` and the like, in any case; an empty value is refused.
  telemetryEnabled: z
    .stringbool({ error: "OTEL_ENABLED must be true or false." })
    .default(false),
});

export interface Config {
  /** The Postgres database the API serves. */
  readonly databaseUrl: string;
  /** The port the API listens on. */
  readonly port: number;
  /** The `iss` of the access tokens the API accepts; its key set is found under it. */
  readonly oidcIssuer: string;
  /** The `aud` the access tokens the API accepts must carry. */
  readonly oidcAudience: string;
  /** The Assistant service's address; the replies route sends it each Reply request. */
  readonly assistantUrl: string;
  /**
   * Soren's address; the search routes call it. Its path is kept, so Soren may
   * sit under a prefix (`https://example.org/soren`).
   */
  readonly sorenUrl: string;
  /** Whether `entry.ts` loads `telemetry.ts` before the app. Off unless `OTEL_ENABLED` is true. */
  readonly telemetryEnabled: boolean;
}

/** Reads the config from the environment, or throws what is wrong with it. */
export function readConfig(environment: NodeJS.ProcessEnv): Config {
  const parsed = configSchema.safeParse({
    databaseUrl: environment.DATABASE_URL,
    port: environment.PORT,
    oidcIssuer: environment.OIDC_ISSUER,
    oidcAudience: environment.OIDC_AUDIENCE,
    assistantUrl: environment.ASSISTANT_URL,
    sorenUrl: environment.SOREN_URL,
    telemetryEnabled: environment.OTEL_ENABLED,
  });
  if (!parsed.success) {
    throw new Error(
      `The environment is not a valid config:\n${z.prettifyError(parsed.error)}`,
      { cause: parsed.error },
    );
  }
  return parsed.data;
}
