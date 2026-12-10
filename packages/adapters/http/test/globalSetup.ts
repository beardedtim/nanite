import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { migrate } from "@nanite/service-api";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import postgres from "postgres";
import type { TestProject } from "vitest/node";
import { databaseUrl, ignoreNotice, templateDatabase } from "./database";

// A copy of services/api/test/globalSetup.ts: a service exports nothing for
// tests, so its database helpers are not shared.

declare module "vitest" {
  export interface ProvidedContext {
    /** The test server, connected to its default database. */
    databaseUrl: string;
  }
}

const image = "paradedb/paradedb:0.28.0-pg18";
const dockerCheckMs = 15_000;

// `docker info` honours DOCKER_HOST strictly. Testcontainers falls back to the
// default socket, and fails with a stack trace instead of a reason.
async function requireDocker(): Promise<void> {
  try {
    await promisify(execFile)("docker", ["info"], { timeout: dockerCheckMs });
  } catch {
    // biome-ignore lint/style/useErrorCause: the `docker info` output would bury the one fact that matters.
    throw new Error(
      "pnpm test:slow needs Docker running (the slow tests use a real ParadeDB database).",
    );
  }
}

/**
 * Starts one ParadeDB container for the whole run and migrates a template
 * database once with the API's own migrations. Each test then copies the
 * template (see `database.ts`).
 */
export async function setup(
  project: TestProject,
): Promise<() => Promise<void>> {
  await requireDocker();
  const container = await new PostgreSqlContainer(image).start();
  const serverUrl = container.getConnectionUri();

  const server = postgres(serverUrl, { onnotice: ignoreNotice });
  try {
    await server`create database ${server(templateDatabase)}`;
  } finally {
    await server.end();
  }
  // `create database … template` refuses a template someone is connected to,
  // so this client is closed before any test runs.
  const template = postgres(databaseUrl(serverUrl, templateDatabase), {
    onnotice: ignoreNotice,
  });
  try {
    await migrate(template);
  } finally {
    await template.end();
  }

  project.provide("databaseUrl", serverUrl);
  return async () => {
    await container.stop();
  };
}
