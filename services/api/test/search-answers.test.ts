import { describe, expect, it } from "vitest";
import { apiOnSoren, fakeSoren, postSearch, searchBody } from "./soren";
import {
  json,
  passageIds,
  sorenCursor,
  sorenHit,
  sorenSearch,
} from "./sorenAnswers";

const ok = 200;

// Soren's field names that are not camelCase, kept out of the object literals.
const nextCursor = "next_cursor";
const sectionPath = "section_path";
const eraLabel = "era_label";
const traditionLabels = "tradition_labels";

/** The status and body of a search of CCEL for "grace" when Soren answers `body`. */
async function answerTo(body: unknown) {
  const { soren } = fakeSoren({ search: () => json(body) });
  const response = await postSearch(apiOnSoren(soren), searchBody());
  return { status: response.status, body: await response.json() };
}

/** The Passages of the page when Soren's only hit is `hit`. */
async function passagesFor(hit: Record<string, unknown>): Promise<unknown> {
  const { body } = await answerTo(sorenSearch({ hits: [hit] }));
  return (body as { passages?: unknown }).passages;
}

describe("POST /v0/search: what it answers", () => {
  it("maps Soren's page to nanite's, its facets to options by Collection and Filter", async () => {
    const cursor = sorenCursor(10);
    const answer = await answerTo(
      sorenSearch({
        total: 123,
        [nextCursor]: cursor,
        hits: [
          sorenHit(),
          sorenHit({
            id: passageIds.verse,
            source: "bible",
            title: "John",
            label: "John 3:16",
            [sectionPath]: ["John", "3"],
            by: "New International Version",
            [eraLabel]: null,
            [traditionLabels]: [],
            snippet: "For God so <b>loved</b> the world",
          }),
        ],
        facets: {
          ccel: {
            author: [
              { key: "augustine", name: "Augustine of Hippo", count: 12 },
            ],
            tradition: [
              { key: "protestant", name: "Protestant", count: 4 },
              {
                key: "anglican",
                name: "Anglican",
                count: 1,
                parent: "protestant",
              },
            ],
          },
          bible: {
            translation: [
              { key: "NIV", name: "New International Version", count: 9 },
            ],
          },
        },
      }),
    );

    expect(answer).toStrictEqual({
      status: ok,
      body: {
        passages: [
          {
            ref: { collectionId: "ccel", id: passageIds.confessions },
            title: "Chapter 1",
            summary: "Great art thou, O Lord, and greatly to be praised",
            details: [
              { label: "By", value: "Augustine of Hippo" },
              { label: "Work", value: "Confessions" },
              { label: "Era", value: "Nicene and Post-Nicene (325–451)" },
              { label: "Tradition", value: "Early church" },
            ],
          },
          {
            ref: { collectionId: "bible", id: passageIds.verse },
            title: "John 3:16",
            summary: "For God so loved the world",
            details: [
              { label: "By", value: "New International Version" },
              { label: "Work", value: "John" },
            ],
          },
        ],
        total: 123,
        next: cursor,
        options: {
          ccel: {
            author: [
              { value: "augustine", label: "Augustine of Hippo", count: 12 },
            ],
            tradition: [
              { value: "protestant", label: "Protestant", count: 4 },
              {
                value: "anglican",
                label: "Anglican",
                count: 1,
                parent: "protestant",
              },
            ],
          },
          bible: {
            translation: [
              { value: "NIV", label: "New International Version", count: 9 },
            ],
          },
        },
      },
    });
  });

  it("answers next as null on the last page", async () => {
    const { body } = await answerTo(sorenSearch({ [nextCursor]: null }));

    expect(body).toMatchObject({ next: null });
  });

  it("answers an empty page, with each Filter's empty options, when nothing matches", async () => {
    const answer = await answerTo(
      sorenSearch({
        total: 0,
        hits: [],
        facets: { ccel: { author: [], era: [], tradition: [] } },
      }),
    );

    expect(answer).toStrictEqual({
      status: ok,
      body: {
        passages: [],
        total: 0,
        next: null,
        options: { ccel: { author: [], era: [], tradition: [] } },
      },
    });
  });

  it("names a passage with no label by the last part of where it sits", async () => {
    const passages = await passagesFor(
      sorenHit({ label: "", [sectionPath]: ["Book I", "Chapter 2", ""] }),
    );

    expect(passages).toMatchObject([{ title: "Chapter 2" }]);
  });

  it("names a passage with no label and nowhere to sit by its book", async () => {
    const passages = await passagesFor(
      sorenHit({ label: "", [sectionPath]: [], title: "Confessions" }),
    );

    expect(passages).toMatchObject([{ title: "Confessions" }]);
  });

  it("marks a footnote", async () => {
    const passages = await passagesFor(
      sorenHit({ kind: "note", label: "Note 3" }),
    );

    expect(passages).toMatchObject([{ title: "Note 3 (footnote)" }]);
  });

  it("shows the snippet as plain text: its marks removed, its escapes decoded", async () => {
    const passages = await passagesFor(
      sorenHit({ snippet: "<b>L&amp;N</b> &lt;x&gt;" }),
    );

    expect(passages).toMatchObject([{ summary: "L&N <x>" }]);
  });

  it("decodes each escape once, by name or by number, and keeps one it does not know", async () => {
    const passages = await passagesFor(
      sorenHit({
        snippet: "&quot;said&quot; &#39;so&#x27; &amp;lt; &unknown;",
      }),
    );

    expect(passages).toMatchObject([{ summary: `"said" 'so' &lt; &unknown;` }]);
  });

  it("keeps the several traditions of an author in one detail", async () => {
    const passages = await passagesFor(
      sorenHit({
        [traditionLabels]: ["Protestant (Anglican, Brethren)", "Catholic"],
      }),
    );

    expect(passages).toMatchObject([
      {
        details: [
          { label: "By" },
          { label: "Work" },
          { label: "Era" },
          {
            label: "Tradition",
            value: "Protestant (Anglican, Brethren), Catholic",
          },
        ],
      },
    ]);
  });

  it("leaves out an empty author and work", async () => {
    const passages = await passagesFor(
      sorenHit({ by: "", title: " ", [eraLabel]: null, [traditionLabels]: [] }),
    );

    expect(passages).toMatchObject([{ details: [] }]);
  });
});
