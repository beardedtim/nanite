// The Lookup each library call adds to the Reply, on the fake Soren MCP
// server: the label the service writes for each tool, the Passages it
// returned, and where the chunk comes in the Reply.
import { describe, expect, it } from "vitest";
import type { ModelEvent } from "../src/model/model";
import { freshDatabase } from "./database";
import {
  assistantWithLibrary,
  callOnce,
  fakeSoren,
  libraryCollections,
  lookups,
} from "./library";
import { fakeSorenPassages } from "./sorenMcpCorpus";
import {
  calls,
  chunksOf,
  envelope,
  postReply,
  recordingModel,
  says,
} from "./support";

const { confessions, verse } = fakeSorenPassages;

describe("a Lookup", () => {
  it.each([
    {
      title: "a search of one source names its Collection, and lists the hits",
      name: "search_passages",
      args: { query: "grace", sources: [{ source: "ccel" }] },
      label: "Searched “grace” in Writings: 214 matches",
      passages: [confessions],
    },
    {
      title: "a search of every source says the library",
      name: "search_passages",
      args: { query: "grace" },
      label: "Searched “grace” in the library: 217 matches",
      passages: [confessions, verse],
    },
    {
      title: "a search of two sources names both",
      name: "search_passages",
      args: {
        query: "grace",
        sources: [{ source: "ccel" }, { source: "bible" }],
      },
      label: "Searched “grace” in Writings and Bible translations: 217 matches",
      passages: [confessions, verse],
    },
    {
      title: "a read names the Passage's place",
      name: "read_passage",
      args: { id: confessions.id },
      label: "Read Confessions › Book I › Chapter 1",
      passages: [confessions],
    },
    {
      title: "a read of an ID in upper case gives Soren's ID",
      name: "read_passage",
      args: { id: verse.id.toUpperCase() },
      label: "Read John 3:16 (CEB)",
      passages: [verse],
    },
    {
      title: "an author lookup names the name",
      name: "find_authors",
      args: { name: "augustin" },
      label: "Looked up authors named “augustin”",
      passages: [],
    },
    {
      title: "an author lookup with no name",
      name: "find_authors",
      args: {},
      label: "Looked up authors",
      passages: [],
    },
    {
      title: "a look at the corpus",
      name: "describe_corpus",
      args: {},
      label: "Looked at what the library holds",
      passages: [],
    },
  ])("$title", async ({ name, args, label, passages }) => {
    const soren = await fakeSoren();

    const { chunks } = await callOnce(soren.url, name, args);

    expect(lookups(chunks)).toStrictEqual([
      { type: "lookup", label, ok: true, passages },
    ]);
  });

  it("names a source by its key when the Reply's Collections do not list it", async () => {
    const soren = await fakeSoren();

    const { chunks } = await callOnce(
      soren.url,
      "search_passages",
      { query: "grace", sources: [{ source: "bible" }] },
      [],
    );

    expect(lookups(chunks)).toMatchObject([
      { label: "Searched “grace” in bible: 3 matches" },
    ]);
  });

  it("is sent whole after the call returns, between the Model's Parts", async () => {
    const soren = await fakeSoren();
    const pool = await freshDatabase();
    const { model } = recordingModel((_input, call): ModelEvent[] =>
      call === 0
        ? [
            { type: "text", text: "Let me look." },
            ...calls("read_passage", JSON.stringify({ id: confessions.id })),
          ]
        : says("Found it."),
    );

    const chunks = await chunksOf(
      await postReply(
        assistantWithLibrary(pool, model, soren.url),
        envelope("Read", { collections: libraryCollections }),
      ),
    );

    expect(chunks).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Let me look." },
      { type: "partFinished" },
      {
        type: "lookup",
        label: "Read Confessions › Book I › Chapter 1",
        ok: true,
        passages: [confessions],
      },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Found it." },
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });
});
