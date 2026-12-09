import { describe, expect, it } from "vitest";
import { displayTitle, noteSchema, sortByUpdatedNewestFirst } from "./note";
import { aNote } from "./testPorts";

describe("displayTitle", () => {
  it("shows the title the user gave the note", () => {
    expect(displayTitle(aNote({ title: "Groceries" }))).toBe("Groceries");
  });

  it("calls a note without a title Untitled", () => {
    expect(displayTitle(aNote({ title: "" }))).toBe("Untitled");
  });

  it("treats a title of only spaces as no title", () => {
    expect(displayTitle(aNote({ title: "  \n " }))).toBe("Untitled");
  });
});

describe("sortByUpdatedNewestFirst", () => {
  it("puts the most recently edited note first", () => {
    const older = aNote({ id: "a", updatedAt: "2026-12-01T09:00:00.000Z" });
    const newest = aNote({ id: "b", updatedAt: "2026-12-03T09:00:00.000Z" });
    const middle = aNote({ id: "c", updatedAt: "2026-12-02T09:00:00.000Z" });

    const ids = sortByUpdatedNewestFirst([older, newest, middle]).map(
      (note) => note.id,
    );

    expect(ids).toStrictEqual(["b", "c", "a"]);
  });

  it("compares times, not text, when timestamps differ in precision", () => {
    const earlier = aNote({ id: "a", updatedAt: "2026-12-01T09:00:00Z" });
    const later = aNote({ id: "b", updatedAt: "2026-12-01T09:00:00.500Z" });

    const ids = sortByUpdatedNewestFirst([earlier, later]).map(
      (note) => note.id,
    );

    expect(ids).toStrictEqual(["b", "a"]);
  });

  it("keeps the given order for notes edited at the same time", () => {
    const first = aNote({ id: "a" });
    const second = aNote({ id: "b" });

    const ids = sortByUpdatedNewestFirst([first, second]).map(
      (note) => note.id,
    );

    expect(ids).toStrictEqual(["a", "b"]);
  });

  it("leaves the list it was given untouched", () => {
    const notes = [
      aNote({ id: "a", updatedAt: "2026-12-01T09:00:00.000Z" }),
      aNote({ id: "b", updatedAt: "2026-12-02T09:00:00.000Z" }),
    ];

    sortByUpdatedNewestFirst(notes);

    expect(notes.map((note) => note.id)).toStrictEqual(["a", "b"]);
  });
});

describe("noteSchema", () => {
  it("accepts a well-formed note", () => {
    expect(noteSchema.safeParse(aNote()).success).toBe(true);
  });

  it("rejects a note without an ID", () => {
    expect(noteSchema.safeParse(aNote({ id: "" })).success).toBe(false);
  });

  it("rejects a timestamp that is not UTC ISO 8601", () => {
    expect(
      noteSchema.safeParse(aNote({ updatedAt: "9 December 2026" })).success,
    ).toBe(false);
  });
});
