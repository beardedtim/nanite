import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import { createApi } from "../src/api";
import { assistantNeverCalled } from "./assistant";
import { sorenNeverCalled } from "./soren";
import { refuseEveryToken } from "./tokens";

const notFound = 404;

// No route here reaches the database, and a `pg` pool connects on its
// first query, so this pool never opens a connection.
const neverUsed = new Pool({
  connectionString: "postgres://nobody@localhost:1/nowhere",
});

function ignoreLog(): void {
  // Nothing to record.
}

describe("the API", () => {
  it("answers an unknown route with 404 and an error body", async () => {
    const api = createApi({
      pool: neverUsed,
      log: ignoreLog,
      verifyToken: refuseEveryToken,
      assistant: assistantNeverCalled(),
      soren: sorenNeverCalled(),
    });

    const response = await api.request("/nowhere");

    expect(response.status).toBe(notFound);
    expect(await response.json()).toStrictEqual({ error: "No such route." });
  });
});
