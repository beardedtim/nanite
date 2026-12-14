import { describe, expect, it } from "vitest";
import {
  apiOnSoren,
  fakeSoren,
  get,
  searchCalls,
  silentSoren,
  sorenNeverCalled,
} from "./soren";
import { json, passageIds, sorenPassage } from "./sorenAnswers";

const ok = 200;
const unauthorized = 401;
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

/** The path of the passage route for `id` in `collectionId`. */
function passagePath(id: string, collectionId = "ccel"): string {
  return `/v0/collections/${collectionId}/passages/${id}`;
}

describe("GET /v0/collections/:collectionId/passages/:id", () => {
  it("asks Soren for the passage with that ID", async () => {
    const { soren, calls } = fakeSoren();

    await get(apiOnSoren(soren), passagePath(confessions));

    expect(searchCalls(calls)).toStrictEqual([
      { method: "GET", path: `/api/passages/${confessions}`, body: undefined },
    ]);
  });

  it("passes an uppercase ID on as it came, since Soren reads either case", async () => {
    const { soren, calls } = fakeSoren();
    const upper = confessions.toUpperCase();

    await get(apiOnSoren(soren), passagePath(upper));

    expect(searchCalls(calls)).toMatchObject([
      { path: `/api/passages/${upper}` },
    ]);
  });

  it("answers the Passage in full: its whole text, and where it sits as its source", async () => {
    const { soren } = fakeSoren({
      passage: () => json(sorenPassage({ id: confessions, text: longText })),
    });

    const response = await get(apiOnSoren(soren), passagePath(confessions));

    expect(response.status).toBe(ok);
    expect(await response.json()).toStrictEqual({
      passage: {
        ref: { collectionId: "ccel", id: confessions },
        title: "Chapter 1",
        summary: longText.slice(0, summaryLength),
        details: [
          { label: "By", value: "Augustine of Hippo" },
          { label: "Work", value: "Confessions" },
          { label: "Era", value: "Nicene and Post-Nicene (325–451)" },
          { label: "Tradition", value: "Early church" },
        ],
        text: longText,
        source: "Confessions › Book I › Chapter 1",
      },
    });
  });

  it("answers a footnote, marked as one, and its text as Soren sends it", async () => {
    const { soren } = fakeSoren({
      passage: () =>
        json(
          sorenPassage({
            id: note,
            kind: "note",
            label: "",
            [sectionPath]: ["Book I", "Note 3"],
            text: "See L&N, p. 3 &lt;sic&gt;",
          }),
        ),
    });

    const response = await get(apiOnSoren(soren), passagePath(note));

    expect(await response.json()).toMatchObject({
      passage: {
        ref: { collectionId: "ccel", id: note },
        title: "Note 3 (footnote)",
        summary: "See L&N, p. 3 &lt;sic&gt;",
        text: "See L&N, p. 3 &lt;sic&gt;",
      },
    });
  });

  it("answers a Bible verse in its Collection, with no era or traditions", async () => {
    const { soren } = fakeSoren({
      passage: () =>
        json(
          sorenPassage({
            id: verse,
            source: "biblegateway",
            title: "John",
            label: "John 3:16",
            by: "Common English Bible",
            [eraLabel]: null,
            [traditionLabels]: [],
            where: "John 3:16 (CEB)",
            text: "For God so loved the world",
          }),
        ),
    });

    const response = await get(apiOnSoren(soren), passagePath(verse, "bible"));

    expect(await response.json()).toStrictEqual({
      passage: {
        ref: { collectionId: "bible", id: verse },
        title: "John 3:16",
        summary: "For God so loved the world",
        details: [
          { label: "By", value: "Common English Bible" },
          { label: "Work", value: "John" },
        ],
        text: "For God so loved the world",
        source: "John 3:16 (CEB)",
      },
    });
  });

  it("answers null when Soren has no such passage", async () => {
    const { soren } = fakeSoren();

    const response = await get(apiOnSoren(soren), passagePath(missing));

    expect(response.status).toBe(ok);
    expect(await response.json()).toStrictEqual({ passage: null });
  });

  it("answers null for a Collection there is none of, asking Soren only for its sources", async () => {
    const { soren, calls } = fakeSoren();

    const response = await get(
      apiOnSoren(soren),
      passagePath(confessions, "talmud"),
    );

    expect(response.status).toBe(ok);
    expect(await response.json()).toStrictEqual({ passage: null });
    expect(searchCalls(calls)).toStrictEqual([]);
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
    const response = await get(apiOnSoren(sorenNeverCalled()), passagePath(id));

    expect(response.status).toBe(ok);
    expect(await response.json()).toStrictEqual({ passage: null });
  });

  it("answers 401 without a token, and never reaches Soren", async () => {
    const response = await get(
      apiOnSoren(sorenNeverCalled()),
      passagePath(confessions),
      { token: undefined },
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
    const { soren } = fakeSoren({ passage: answer });

    const response = await get(apiOnSoren(soren), passagePath(confessions));

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });

  it("answers 502 when Soren's sources have never been read", async () => {
    const { soren } = fakeSoren({
      sources: () => json({ detail: "down" }, unavailable),
    });

    const response = await get(apiOnSoren(soren), passagePath(confessions));

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });

  it("answers 502 when Soren does not answer within the time limit", async () => {
    const api = apiOnSoren(silentSoren(), {
      sorenTimeLimitMs: shortTimeLimitMs,
    });

    const response = await get(api, passagePath(confessions));

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });
});
