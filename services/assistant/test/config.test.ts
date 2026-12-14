// The config, read from the environment and an optional `.env` file. The
// file is always a temporary one, never `services/assistant/.env`.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { readConfig, withEnvFile } from "../src/config";

const filePort = 9200;
const environmentPort = 9300;

/** An environment holding `variables`, as `[name, value]` pairs. */
function environment(
  variables: readonly (readonly [string, string])[],
): NodeJS.ProcessEnv {
  return Object.fromEntries(variables);
}

/** A `.env` file of `lines`, in a temporary folder removed when the test ends. */
async function envFile(lines: readonly string[]): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "assistant-env-"));
  onTestFinished(async () => {
    await rm(folder, { recursive: true, force: true });
  });
  const path = join(folder, ".env");
  await writeFile(path, `${lines.join("\n")}\n`);
  return path;
}

describe("readConfig", () => {
  it("defaults to the dev database, port 8788, no key, and GLM-5.3 Flash on Together AI", () => {
    const config = readConfig({});
    const database = new URL(config.databaseUrl);

    expect({
      user: database.username,
      password: database.password,
      host: database.host,
      name: database.pathname,
    }).toStrictEqual({
      user: "postgres",
      password: "postgres",
      host: "localhost:9998",
      name: "/assistant",
    });
    expect(config).toMatchObject({
      port: 8788,
      togetherApiKey: undefined,
      togetherBaseUrl: "https://api.together.ai/v1",
      model: "zai-org/GLM-5.3-Flash",
    });
  });

  it("reads every variable", () => {
    expect(
      readConfig(
        environment([
          ["DATABASE_URL", "postgres://someone@db.example:5432/elsewhere"],
          ["PORT", "9100"],
          ["TOGETHER_API_KEY", "dummy"],
          ["TOGETHER_BASE_URL", "http://127.0.0.1:9101/v1"],
          ["ASSISTANT_MODEL", "some/model"],
          ["SOREN_MCP_URL", "http://127.0.0.1:8000/mcp"],
        ]),
      ),
    ).toStrictEqual({
      databaseUrl: "postgres://someone@db.example:5432/elsewhere",
      port: 9100,
      togetherApiKey: "dummy",
      togetherBaseUrl: "http://127.0.0.1:9101/v1",
      model: "some/model",
      sorenMcpUrl: "http://127.0.0.1:8000/mcp",
    });
  });

  it("counts an empty key as no key", () => {
    expect(
      readConfig(environment([["TOGETHER_API_KEY", ""]])).togetherApiKey,
    ).toBeUndefined();
  });

  it.each([
    ["unset", []],
    ["empty", [["SOREN_MCP_URL", ""]]],
  ] as const)("has no library with SOREN_MCP_URL %s", (_case, variables) => {
    expect(readConfig(environment(variables)).sorenMcpUrl).toBeUndefined();
  });

  it.each(["0", "65536", "8788.5", "http", ""])("refuses PORT=%j", (port) => {
    expect(() => readConfig(environment([["PORT", port]]))).toThrow(
      "PORT must be a port number (1–65535).",
    );
  });

  it.each([
    ["DATABASE_URL", "not a url", "DATABASE_URL must be a URL."],
    ["TOGETHER_BASE_URL", "together", "TOGETHER_BASE_URL must be a URL."],
    ["ASSISTANT_MODEL", "", "ASSISTANT_MODEL must not be empty."],
    [
      "SOREN_MCP_URL",
      "not a url",
      "SOREN_MCP_URL must be an http or https URL.",
    ],
    [
      "SOREN_MCP_URL",
      "ftp://soren.example/mcp",
      "SOREN_MCP_URL must be an http or https URL.",
    ],
  ])("refuses a bad %s (%j)", (name, value, message) => {
    expect(() => readConfig(environment([[name, value]]))).toThrow(message);
  });

  it("never puts the key in its error", () => {
    expect(() =>
      readConfig(
        environment([
          ["TOGETHER_API_KEY", "dummy"],
          ["PORT", "x"],
        ]),
      ),
    ).toThrow(
      expect.objectContaining({
        message: expect.not.stringContaining("dummy"),
      }),
    );
  });
});

describe("withEnvFile", () => {
  it("adds the file's variables", async () => {
    const path = await envFile([
      "# a comment",
      "TOGETHER_API_KEY=from-file",
      `PORT=${filePort}`,
    ]);

    const config = readConfig(await withEnvFile(path, {}));

    expect(config.togetherApiKey).toBe("from-file");
    expect(config.port).toBe(filePort);
  });

  it("lets a variable already in the environment win, even an empty one", async () => {
    const path = await envFile([
      "TOGETHER_API_KEY=from-file",
      `PORT=${filePort}`,
    ]);

    const config = readConfig(
      await withEnvFile(
        path,
        environment([
          ["PORT", String(environmentPort)],
          ["TOGETHER_API_KEY", ""],
        ]),
      ),
    );

    expect(config.port).toBe(environmentPort);
    expect(config.togetherApiKey).toBeUndefined();
  });

  it("skips a file that does not exist", async () => {
    const path = join(await envFile([]), "..", "missing.env");

    expect(
      await withEnvFile(path, environment([["PORT", "9400"]])),
    ).toStrictEqual(environment([["PORT", "9400"]]));
  });

  it("does not change the environment it is given", async () => {
    const path = await envFile([`PORT=${filePort}`]);
    const given = {};

    await withEnvFile(path, given);

    expect(given).toStrictEqual({});
  });
});
