import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { z } from "zod";

// The defaults match `compose.yaml`, so `pnpm dev:assistant` needs no environment.
const defaultDatabaseUrl =
  // biome-ignore lint/security/noSecrets: the local dev database's password, as compose.yaml sets it.
  "postgres://postgres:postgres@localhost:9998/assistant";
const defaultPort = 8788;
const defaultTogetherBaseUrl = "https://api.together.ai/v1";
const defaultModel = "zai-org/GLM-5.3-Flash";
const highestPort = 65_535;

const portError = `PORT must be a port number (1–${highestPort}).`;
const sorenMcpUrlError = "SOREN_MCP_URL must be an http or https URL.";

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
  // An empty key counts as no key, so `.env.example`'s `TOGETHER_API_KEY=` picks the fake.
  togetherApiKey: z
    .string()
    .optional()
    .transform((key) => (key === "" ? undefined : key)),
  togetherBaseUrl: z
    .url({ error: "TOGETHER_BASE_URL must be a URL." })
    .default(defaultTogetherBaseUrl),
  model: z
    .string({ error: "ASSISTANT_MODEL must be text." })
    .min(1, { error: "ASSISTANT_MODEL must not be empty." })
    .default(defaultModel),
  // Empty counts as unset, so `.env.example`'s `SOREN_MCP_URL=` means no library.
  sorenMcpUrl: z
    .literal("")
    .or(z.url({ protocol: /^https?$/u, error: sorenMcpUrlError }))
    .optional()
    .transform((url) => (url === "" ? undefined : url)),
});

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export interface Config {
  /** The Postgres database the service stores Conversations in. */
  readonly databaseUrl: string;
  /** The port the service listens on, on 127.0.0.1. */
  readonly port: number;
  /** The Together AI key; undefined when unset or empty, which picks the fake Model. Never print it. */
  readonly togetherApiKey: string | undefined;
  /** Where Together AI's OpenAI-compatible API is. */
  readonly togetherBaseUrl: string;
  /** The Together AI model ID. */
  readonly model: string;
  /** Soren's MCP server; undefined when unset or empty, which leaves the Assistant with no library. */
  readonly sorenMcpUrl: string | undefined;
}

/** Reads the config from the environment, or throws what is wrong with it. */
export function readConfig(environment: NodeJS.ProcessEnv): Config {
  const parsed = configSchema.safeParse({
    databaseUrl: environment.DATABASE_URL,
    port: environment.PORT,
    togetherApiKey: environment.TOGETHER_API_KEY,
    togetherBaseUrl: environment.TOGETHER_BASE_URL,
    model: environment.ASSISTANT_MODEL,
    sorenMcpUrl: environment.SOREN_MCP_URL,
  });
  if (!parsed.success) {
    throw new Error(
      `The environment is not a valid config:\n${z.prettifyError(parsed.error)}`,
      { cause: parsed.error },
    );
  }
  return parsed.data;
}

/**
 * `environment` with the variables of the `.env` file at `path` added, when
 * the file exists. A variable already set in `environment` wins over the
 * file. Neither is changed.
 */
export async function withEnvFile(
  path: string,
  environment: NodeJS.ProcessEnv,
): Promise<NodeJS.ProcessEnv> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (error) {
    if (isMissingFile(error)) {
      return { ...environment };
    }
    throw error;
  }
  return { ...parseEnv(text), ...environment };
}
