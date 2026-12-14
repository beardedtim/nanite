import { describe, expect, it } from "vitest";
import { collections, collectionsIn, listing } from "./collections";
import { apiOnSoren, fakeSoren, get, silentSoren } from "./soren";
import { json } from "./sorenAnswers";

const unavailable = 503;
const shortTimeLimitMs = 50;

const perSearch = "per-search";

describe("GET /v0/manifest: the Collections", () => {
  it("lists one Collection per Soren source, in Soren's order and words", async () => {
    const { soren, calls } = fakeSoren();

    const response = await get(apiOnSoren(soren), "/v0/manifest");

    expect(await collectionsIn(response)).toStrictEqual(listing(collections));
    expect(calls).toStrictEqual([
      { method: "GET", path: "/api/sources", body: undefined },
    ]);
  });

  it("passes range and text Filters on with the fields Soren gives, leaving out the rest", async () => {
    const { soren } = fakeSoren({
      sources: () =>
        json({
          sources: [
            {
              key: "ccel",
              name: "CCEL",
              description: "Writings.",
              filters: [
                { key: "year", name: "Year", kind: "range", min: 100, step: 1 },
                {
                  key: "work",
                  name: "Work",
                  kind: "text",
                  placeholder: "Confessions",
                },
                { key: "title", name: "Title", kind: "text" },
              ],
            },
          ],
        }),
    });

    const response = await get(apiOnSoren(soren), "/v0/manifest");

    expect(await collectionsIn(response)).toStrictEqual(
      listing([
        {
          id: "ccel",
          label: "CCEL",
          description: "Writings.",
          filters: [
            { kind: "range", key: "year", label: "Year", min: 100, step: 1 },
            {
              kind: "text",
              key: "work",
              label: "Work",
              placeholder: "Confessions",
            },
            { kind: "text", key: "title", label: "Title" },
          ],
        },
      ]),
    );
  });

  it("leaves out a Filter of a kind it does not know, or that it cannot read, and keeps the rest", async () => {
    const { soren } = fakeSoren({
      sources: () =>
        json({
          sources: [
            {
              key: "ccel",
              name: "CCEL",
              description: "Writings.",
              filters: [
                { key: "near", name: "Near", kind: "map" },
                { key: "broken", kind: "choice", options: "fixed" },
                {
                  key: "translation",
                  name: "Translation",
                  kind: "choice",
                  options: perSearch,
                },
                { key: "translation", name: "Again", kind: "text" },
              ],
            },
            { key: "broken" },
            { key: "ccel", name: "Again", description: "", filters: [] },
          ],
        }),
    });

    const response = await get(apiOnSoren(soren), "/v0/manifest");

    expect(await collectionsIn(response)).toStrictEqual(
      listing([
        {
          id: "ccel",
          label: "CCEL",
          description: "Writings.",
          filters: [
            { kind: "choice", key: "translation", label: "Translation" },
          ],
        },
      ]),
    );
  });

  it.each<[string, () => Response | Promise<Response>]>([
    ["cannot be reached", () => Promise.reject(new TypeError("fetch failed"))],
    ["answers 503", () => json({ detail: "database down" }, unavailable)],
    ["answers what nanite cannot read", () => json({ sources: "all" })],
  ])(
    "lists no Collections, and still answers, when Soren %s",
    async (_case, answer) => {
      const { soren } = fakeSoren({ sources: answer });

      const response = await get(apiOnSoren(soren), "/v0/manifest");

      expect(await collectionsIn(response)).toStrictEqual(listing([]));
    },
  );

  it("does not wait for a Soren that does not answer", async () => {
    const api = apiOnSoren(silentSoren(), {
      sorenTimeLimitMs: shortTimeLimitMs,
    });

    const response = await get(api, "/v0/manifest");

    expect(await collectionsIn(response)).toStrictEqual(listing([]));
  });
});
