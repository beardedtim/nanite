import { z } from "zod";

// The defaults match `compose.yaml`, so `pnpm dev:api` needs no environment.
// biome-ignore lint/security/noSecrets: the local dev database's password, as compose.yaml sets it.
const defaultDatabaseUrl = "postgres://postgres:postgres@localhost:9999/nanite";
const defaultPort = 8787;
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
});

export interface Config {
  /** The Postgres database the API serves. */
  readonly databaseUrl: string;
  /** The port the API listens on. */
  readonly port: number;
}

/** Reads the config from the environment, or throws what is wrong with it. */
export function readConfig(environment: NodeJS.ProcessEnv): Config {
  const parsed = configSchema.safeParse({
    databaseUrl: environment.DATABASE_URL,
    port: environment.PORT,
  });
  if (!parsed.success) {
    throw new Error(
      `The environment is not a valid config:\n${z.prettifyError(parsed.error)}`,
      { cause: parsed.error },
    );
  }
  return parsed.data;
}
