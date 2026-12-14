import { describe, expect, it } from "vitest";
import { sorenAt } from "../src/search/soren";

/** Where `sorenAt(baseUrl)` sends a request for `path`. */
async function sentTo(baseUrl: string, path: string): Promise<string> {
  const sent: string[] = [];
  const soren = sorenAt(baseUrl, (request) => {
    sent.push(request.url);
    return Promise.resolve(new Response(null));
  });
  await soren(new Request(`http://soren${path}`));
  return sent.join(", ");
}

describe("sorenAt", () => {
  it.each(["https://example.org/soren", "https://example.org/soren/"])(
    "appends the request's path and query to the path of %s",
    async (baseUrl) => {
      expect(await sentTo(baseUrl, "/api/search?q=x")).toBe(
        "https://example.org/soren/api/search?q=x",
      );
    },
  );

  it("sends to the origin when the base URL has no path", async () => {
    expect(await sentTo("http://127.0.0.1:9900", "/api/passages/7")).toBe(
      "http://127.0.0.1:9900/api/passages/7",
    );
  });

  it("passes the request's signal on", async () => {
    const controller = new AbortController();
    const signals: AbortSignal[] = [];
    const soren = sorenAt("http://127.0.0.1:9900", (request) => {
      signals.push(request.signal);
      return Promise.resolve(new Response(null));
    });

    await soren(
      new Request("http://soren/api/search?q=x", {
        signal: controller.signal,
      }),
    );
    controller.abort();

    expect(signals.map((signal) => signal.aborted)).toStrictEqual([true]);
  });
});
