import { describe, expect, it } from "vitest";
import {
  apiOnSoren,
  get,
  json,
  passageIds,
  recordingSoren,
  searchPath,
  sorenHit,
  sorenSearch,
} from "./soren";

// Soren's field names that are not camelCase, kept out of the object literals.
const nextOffset = "next_offset";
const sectionPath = "section_path";
const eraLabel = "era_label";
const traditionLabels = "tradition_labels";

const types = [
  { value: "writings", label: "Writings", count: null },
  { value: "bible", label: "Bible", count: null },
];

/** The status and body of `GET /v0/search?q=grace` when Soren answers `body`. */
async function answerTo(body: unknown) {
  const { soren } = recordingSoren(() => json(body));
  const response = await get(apiOnSoren(soren), searchPath({ q: "grace" }));
  return { status: response.status, body: await response.json() };
}

/** The Passages of the page when Soren's only hit is `hit`. */
async function passagesFor(hit: Record<string, unknown>): Promise<unknown> {
  const { body } = await answerTo(sorenSearch({ hits: [hit] }));
  return (body as { passages?: unknown }).passages;
}

describe("GET /v0/search: what it answers", () => {
  it("maps Soren's page to nanite's", async () => {
    const answer = await answerTo(
      sorenSearch({
        total: 123,
        [nextOffset]: 10,
        facets: {
          authors: [
            { key: "augustine", name: "Augustine of Hippo", count: 12 },
            { key: "luther", name: "Martin Luther", count: 3 },
          ],
          eras: [
            { key: "300-600", name: "300–600", count: 12 },
            { key: "1500-1700", name: "1500–1700", count: 4 },
          ],
          traditions: [
            { key: "early", name: "Early church", count: 12 },
            {
              key: "protestant",
              name: "Protestant",
              count: 4,
              families: [
                { key: "anglican", name: "Anglican", count: 1 },
                { key: "lutheran", name: "Lutheran", count: 3 },
              ],
            },
            { key: "catholic", name: "Catholic", count: 2, families: [] },
          ],
          translations: [{ key: "CEB", name: "CEB", count: 9 }],
        },
      }),
    );

    expect(answer).toStrictEqual({
      status: 200,
      body: {
        passages: [
          {
            id: passageIds.confessions,
            title: "Chapter 1",
            author: "Augustine of Hippo",
            work: "Confessions",
            era: "300–600",
            traditions: ["Early church"],
            summary: "Great art thou, O Lord, and greatly to be praised",
          },
        ],
        total: 123,
        next: "10",
        facets: {
          types,
          authors: [
            { value: "augustine", label: "Augustine of Hippo", count: 12 },
            { value: "luther", label: "Martin Luther", count: 3 },
          ],
          eras: [
            { value: "300-600", label: "300–600", count: 12 },
            { value: "1500-1700", label: "1500–1700", count: 4 },
          ],
          traditions: [
            { value: "early", label: "Early church", count: 12 },
            { value: "protestant", label: "Protestant", count: 4 },
            { value: "anglican", label: "Protestant (Anglican)", count: 1 },
            { value: "lutheran", label: "Protestant (Lutheran)", count: 3 },
            { value: "catholic", label: "Catholic", count: 2 },
          ],
        },
      },
    });
  });

  it("answers next as null on the last page", async () => {
    const { body } = await answerTo(sorenSearch({ [nextOffset]: null }));

    expect(body).toMatchObject({ next: null });
  });

  it("answers an empty page, with both types, when nothing matches", async () => {
    const answer = await answerTo(
      sorenSearch({
        total: 0,
        hits: [],
        facets: { authors: [], eras: [], traditions: [], translations: [] },
      }),
    );

    expect(answer).toStrictEqual({
      status: 200,
      body: {
        passages: [],
        total: 0,
        next: null,
        facets: { types, authors: [], eras: [], traditions: [] },
      },
    });
  });

  it("names a Bible verse by its label, shows it by its collection, with no era or traditions", async () => {
    const passages = await passagesFor(
      sorenHit({
        id: passageIds.verse,
        source: "biblegateway",
        title: "John",
        label: "John 3:16",
        [sectionPath]: ["John", "3"],
        by: "Common English Bible",
        [eraLabel]: null,
        [traditionLabels]: [],
        snippet: "For God so <b>loved</b> the world",
      }),
    );

    expect(passages).toStrictEqual([
      {
        id: passageIds.verse,
        title: "John 3:16",
        author: "Common English Bible",
        work: "John",
        era: null,
        traditions: [],
        summary: "For God so loved the world",
      },
    ]);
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

  it("keeps the several traditions of an author", async () => {
    const passages = await passagesFor(
      sorenHit({
        [traditionLabels]: ["Protestant (Anglican, Brethren)", "Catholic"],
      }),
    );

    expect(passages).toMatchObject([
      { traditions: ["Protestant (Anglican, Brethren)", "Catholic"] },
    ]);
  });
});
