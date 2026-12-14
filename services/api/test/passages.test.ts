import { describe, expect, it } from "vitest";
import {
  apiOnSoren,
  get,
  json,
  passageIds,
  recordingSoren,
  silentSoren,
  sorenNeverCalled,
  sorenPassage,
} from "./soren";

const ok = 200;
const unauthorized = 401;
const notFound = 404;
const unprocessable = 422;
const failed = 500;
const badGateway = 502;
const unavailable = 503;
const shortTimeLimitMs = 50;
/** How much of its text a Passage's summary holds. */
const summaryLength = 200;
const { confessions, note, verse, missing } = passageIds;

// Soren's field names that are not camelCase, kept out of the object literals.
const sectionPath = "section_path";
const eraLabel = "era_label";
const traditionLabels = "tradition_labels";

const searchUnavailable = { error: "Search is unavailable." };

/** A text longer than a summary: 250 characters. */
const longText = `${"Great art thou, O Lord. ".repeat(10)}And so on.`;

describe("GET /v0/passages/:id", () => {
  it("asks Soren for the passage with that ID", async () => {
    const { soren, received } = recordingSoren(() => json(sorenPassage()));

    await get(apiOnSoren(soren), `/v0/passages/${confessions}`);

    expect(received.map((url) => `${url.pathname}${url.search}`)).toStrictEqual(
      [`/api/passages/${confessions}`],
    );
  });

  it("passes an uppercase ID on as it came, since Soren reads either case", async () => {
    const { soren, received } = recordingSoren(() => json(sorenPassage()));
    const upper = confessions.toUpperCase();

    await get(apiOnSoren(soren), `/v0/passages/${upper}`);

    expect(received.map((url) => url.pathname)).toStrictEqual([
      `/api/passages/${upper}`,
    ]);
  });

  it("answers the Passage in full: its whole text, and where it sits as its source", async () => {
    const { soren } = recordingSoren(() =>
      json(sorenPassage({ id: confessions, text: longText })),
    );

    const response = await get(
      apiOnSoren(soren),
      `/v0/passages/${confessions}`,
    );

    expect(response.status).toBe(ok);
    expect(await response.json()).toStrictEqual({
      passage: {
        id: confessions,
        title: "Chapter 1",
        author: "Augustine of Hippo",
        work: "Confessions",
        era: "300–600",
        traditions: ["Early church"],
        summary: longText.slice(0, summaryLength),
        text: longText,
        source: "Confessions › Book I › Chapter 1",
      },
    });
  });

  it("answers a footnote, marked as one, and its text as Soren sends it", async () => {
    const { soren } = recordingSoren(() =>
      json(
        sorenPassage({
          id: note,
          kind: "note",
          label: "",
          [sectionPath]: ["Book I", "Note 3"],
          text: "See L&N, p. 3 &lt;sic&gt;",
        }),
      ),
    );

    const response = await get(apiOnSoren(soren), `/v0/passages/${note}`);

    expect(await response.json()).toMatchObject({
      passage: {
        id: note,
        title: "Note 3 (footnote)",
        summary: "See L&N, p. 3 &lt;sic&gt;",
        text: "See L&N, p. 3 &lt;sic&gt;",
      },
    });
  });

  it("answers a Bible verse with no era or traditions", async () => {
    const { soren } = recordingSoren(() =>
      json(
        sorenPassage({
          id: verse,
          title: "John",
          label: "John 3:16",
          by: "Common English Bible",
          [eraLabel]: null,
          [traditionLabels]: [],
          where: "John 3:16 (CEB)",
          text: "For God so loved the world",
        }),
      ),
    );

    const response = await get(apiOnSoren(soren), `/v0/passages/${verse}`);

    expect(await response.json()).toStrictEqual({
      passage: {
        id: verse,
        title: "John 3:16",
        author: "Common English Bible",
        work: "John",
        era: null,
        traditions: [],
        summary: "For God so loved the world",
        text: "For God so loved the world",
        source: "John 3:16 (CEB)",
      },
    });
  });

  it("answers null when Soren has no such passage", async () => {
    const { soren } = recordingSoren(() =>
      json({ detail: `no passage ${missing}` }, notFound),
    );

    const response = await get(apiOnSoren(soren), `/v0/passages/${missing}`);

    expect(response.status).toBe(ok);
    expect(await response.json()).toStrictEqual({ passage: null });
  });

  it.each([
    ["letters", "abc"],
    ["an encoded ../x, which arrives as ../x", "%2E%2E%2Fx"],
    ["an encoded 1/../x", "1%2F..%2Fx"],
    ["a row number, as Soren's IDs were", "4242"],
    ["a UUID without its hyphens", confessions.replaceAll("-", "")],
    ["a UUID with a character too many", `${confessions}0`],
    ["a UUID with a letter past f", confessions.replace("f", "g")],
    ["a UUID followed by an encoded /../x", `${confessions}%2F..%2Fx`],
  ])("answers null to %s, and never reaches Soren", async (_case, id) => {
    const response = await get(
      apiOnSoren(sorenNeverCalled()),
      `/v0/passages/${id}`,
    );

    expect(response.status).toBe(ok);
    expect(await response.json()).toStrictEqual({ passage: null });
  });

  it("answers 401 without a token, and never reaches Soren", async () => {
    const response = await get(
      apiOnSoren(sorenNeverCalled()),
      `/v0/passages/${confessions}`,
      {
        token: undefined,
      },
    );

    expect(response.status).toBe(unauthorized);
  });

  it.each<[string, () => Response | Promise<Response>]>([
    [
      "Soren cannot be reached",
      () => Promise.reject(new TypeError("fetch failed")),
    ],
    ["Soren answers 503", () => json({ detail: "missing" }, unavailable)],
    ["Soren answers 500", () => json({ detail: "boom" }, failed)],
    ["Soren answers 422", () => json({ detail: "bad id" }, unprocessable)],
    ["the body is not JSON", () => new Response("<html>", { status: ok })],
    ["the body has no text", () => json(sorenPassage({ text: undefined }))],
    ["the body's id is a row number", () => json(sorenPassage({ id: 4242 }))],
    [
      "the body's id is a string but not a UUID",
      () => json(sorenPassage({ id: "4242" })),
    ],
  ])("answers 502 when %s", async (_case, answer) => {
    const { soren } = recordingSoren(answer);

    const response = await get(
      apiOnSoren(soren),
      `/v0/passages/${confessions}`,
    );

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });

  it("answers 502 when Soren does not answer within the time limit", async () => {
    const api = apiOnSoren(silentSoren(), {
      sorenTimeLimitMs: shortTimeLimitMs,
    });

    const response = await get(api, `/v0/passages/${confessions}`);

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });
});
