import { describe, expect, it } from "vitest";
import {
  brokenClock,
  brokenIds,
  drain,
  fixedClock,
  fixedNow,
  sequentialIds,
} from "../system/testPorts";
import { createNote } from "./createNote";
import { unexpectedNotesFailure } from "./reportingFailures";
import { fakeNotesRepository } from "./testPorts";

const emptyNote = {
  id: "note-1",
  title: "",
  body: "",
  createdAt: fixedNow,
  updatedAt: fixedNow,
};

describe("createNote", () => {
  it("stores an empty note with a fresh ID and the current time", async () => {
    const { repository, saved } = fakeNotesRepository();

    const { result } = await drain(
      createNote(
        {},
        { notes: repository, clock: fixedClock(), ids: sequentialIds("note") },
      ),
    );

    expect(saved).toStrictEqual([emptyNote]);
    expect(result).toStrictEqual(emptyNote);
  });

  it("reports saving, then the created note", async () => {
    const { repository } = fakeNotesRepository();

    const { events } = await drain(
      createNote(
        {},
        { notes: repository, clock: fixedClock(), ids: sequentialIds("note") },
      ),
    );

    expect(events).toStrictEqual([
      { type: "notesSaving" },
      { type: "noteCreated", note: emptyNote },
    ]);
  });

  it("gives each new note its own ID", async () => {
    const { repository, saved } = fakeNotesRepository();
    const ports = {
      notes: repository,
      clock: fixedClock(),
      ids: sequentialIds("note"),
    };

    await drain(createNote({}, ports));
    await drain(createNote({}, ports));

    expect(saved.map((note) => note.id)).toStrictEqual(["note-1", "note-2"]);
  });

  it("reports a failure instead of throwing when storage fails", async () => {
    const { repository } = fakeNotesRepository([], { failing: "everything" });

    const { events, result } = await drain(
      createNote(
        {},
        { notes: repository, clock: fixedClock(), ids: sequentialIds("note") },
      ),
    );

    expect(events).toStrictEqual([
      { type: "notesSaving" },
      { type: "notesFailed", message: "Could not create the note." },
    ]);
    expect(result).toBeUndefined();
  });

  // A clock or ID source that throws is a bug: it reaches the safety net.
  it("reports a failure and stores nothing when the clock fails", async () => {
    const { repository, saved } = fakeNotesRepository();

    const { events, result } = await drain(
      createNote(
        {},
        { notes: repository, clock: brokenClock, ids: sequentialIds("note") },
      ),
    );

    expect(events).toStrictEqual([
      { type: "notesSaving" },
      { type: "notesFailed", message: unexpectedNotesFailure },
    ]);
    expect(result).toBeUndefined();
    expect(saved).toStrictEqual([]);
  });

  it("reports a failure and stores nothing when no ID can be made", async () => {
    const { repository, saved } = fakeNotesRepository();

    const { events, result } = await drain(
      createNote(
        {},
        { notes: repository, clock: fixedClock(), ids: brokenIds },
      ),
    );

    expect(events).toStrictEqual([
      { type: "notesSaving" },
      { type: "notesFailed", message: unexpectedNotesFailure },
    ]);
    expect(result).toBeUndefined();
    expect(saved).toStrictEqual([]);
  });
});
