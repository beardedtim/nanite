import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { migrate } from "@nanite/service-api";
import { migrate as migrateAssistant } from "@nanite/service-assistant";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { escapeIdentifier, Pool } from "pg";
import type { TestProject } from "vitest/node";
import {
  assistantTemplateDatabase,
  databaseUrl,
  onServer,
  templateDatabase,
} from "./database";

// Based on services/api/test/globalSetup.ts. The services export what the
// contract tests run in-process (`migrate`, and the Assistant's app and fake
// Model), but not their test helpers, so the database setup is copied here.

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

/** Creates the database `name` and applies `apply`'s migrations to it. */
async function migrateTemplate(
  serverUrl: string,
  name: string,
  apply: (pool: Pool) => Promise<unknown>,
): Promise<void> {
  await onServer(serverUrl, `create database ${escapeIdentifier(name)}`);
  // `create database … template` refuses a template someone is connected to,
  // so this client is closed before any test runs.
  const template = new Pool({ connectionString: databaseUrl(serverUrl, name) });
  try {
    await apply(template);
  } finally {
    await template.end();
  }
}

/**
 * Starts one ParadeDB container for the whole run and migrates a template
 * database once for each service, the API and the Assistant service, with
 * that service's own migrations. Each test then copies a template (see
 * `database.ts`).
 */
export async function setup(
  project: TestProject,
): Promise<() => Promise<void>> {
  await requireDocker();
  const container = await new PostgreSqlContainer(image).start();
  const serverUrl = container.getConnectionUri();

  await migrateTemplate(serverUrl, templateDatabase, migrate);
  await migrateTemplate(serverUrl, assistantTemplateDatabase, migrateAssistant);

  project.provide("databaseUrl", serverUrl);
  return async () => {
    await container.stop();
  };
}
