import { describe, expect, it } from "vitest";
import { brokenClock, drain, fixedClock, fixedNow } from "../system/testPorts";
import { unexpectedNotesFailure } from "./reportingFailures";
import { aNote, fakeNotesRepository } from "./testPorts";
import { updateNote } from "./updateNote";

const original = aNote({ id: "note-1", title: "Groceries", body: "- milk" });
const edit = { id: "note-1", title: "Shopping", body: "- milk\n- eggs" };
const edited = {
  ...original,
  title: "Shopping",
  body: "- milk\n- eggs",
  updatedAt: fixedNow,
};

describe("updateNote", () => {
  it("stores the new title and body and stamps the edit time", async () => {
    const { repository, saved } = fakeNotesRepository([original]);

    const { result } = await drain(
      updateNote(edit, { notes: repository, clock: fixedClock() }),
    );

    expect(saved).toStrictEqual([edited]);
    expect(result).toStrictEqual(edited);
  });

  it("keeps when the note was created", async () => {
    const { repository, saved } = fakeNotesRepository([original]);

    await drain(updateNote(edit, { notes: repository, clock: fixedClock() }));

    expect(saved[0]?.createdAt).toBe(original.createdAt);
  });

  it("reports saving, then the updated note", async () => {
    const { repository } = fakeNotesRepository([original]);

    const { events } = await drain(
      updateNote(edit, { notes: repository, clock: fixedClock() }),
    );

    expect(events).toStrictEqual([
      { type: "notesSaving" },
      { type: "noteUpdated", note: edited },
    ]);
  });

  it("stores nothing and keeps the edit time when nothing changed", async () => {
    const { repository, saved } = fakeNotesRepository([original]);
    const unchanged = {
      id: original.id,
      title: original.title,
      body: original.body,
    };

    const { events, result } = await drain(
      updateNote(unchanged, { notes: repository, clock: fixedClock() }),
    );

    expect(saved).toStrictEqual([]);
    expect(events).toStrictEqual([{ type: "noteUpdated", note: original }]);
    expect(result).toStrictEqual(original);
  });

  it("refuses to update a note that does not exist", async () => {
    const { repository, saved } = fakeNotesRepository([]);

    const { events, result } = await drain(
      updateNote(edit, { notes: repository, clock: fixedClock() }),
    );

    expect(events).toStrictEqual([
      {
        type: "notesFailed",
        message: "Could not save the note because it no longer exists.",
      },
    ]);
    expect(result).toBeUndefined();
    expect(saved).toStrictEqual([]);
  });

  it("refuses an empty ID without touching storage", async () => {
    const { repository, saved } = fakeNotesRepository([original]);

    const { events, result } = await drain(
      updateNote(
        { ...edit, id: "" },
        { notes: repository, clock: fixedClock() },
      ),
    );

    expect(events).toStrictEqual([
      {
        type: "notesFailed",
        message: "Could not save the note because its details are invalid.",
      },
    ]);
    expect(result).toBeUndefined();
    expect(saved).toStrictEqual([]);
  });

  it("reports a failure instead of throwing when the note cannot be read", async () => {
    const { repository } = fakeNotesRepository([original], {
      failing: "everything",
    });

    const { events, result } = await drain(
      updateNote(edit, { notes: repository, clock: fixedClock() }),
    );

    expect(events).toStrictEqual([
      { type: "notesFailed", message: "Could not save the note." },
    ]);
    expect(result).toBeUndefined();
  });

  it("reports a failure instead of throwing when the save fails", async () => {
    const { repository } = fakeNotesRepository([original], {
      failing: "writes",
    });

    const { events, result } = await drain(
      updateNote(edit, { notes: repository, clock: fixedClock() }),
    );

    expect(events).toStrictEqual([
      { type: "notesSaving" },
      { type: "notesFailed", message: "Could not save the note." },
    ]);
    expect(result).toBeUndefined();
  });

  // A clock that throws is a bug: it reaches the safety net.
  it("reports a failure and stores nothing when the clock fails", async () => {
    const { repository, saved } = fakeNotesRepository([original]);

    const { events, result } = await drain(
      updateNote(edit, { notes: repository, clock: brokenClock }),
    );

    expect(events).toStrictEqual([
      { type: "notesSaving" },
      { type: "notesFailed", message: unexpectedNotesFailure },
    ]);
    expect(result).toBeUndefined();
    expect(saved).toStrictEqual([]);
  });
});
