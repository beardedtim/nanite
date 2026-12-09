import { describe, expect, it } from "vitest";
import type { NotesEvent } from "./events";
import {
  initialNotesState,
  type NotesState,
  notesReducer,
} from "./notesReducer";
import { aNote } from "./testPorts";

const older = aNote({ id: "a", updatedAt: "2026-12-01T09:00:00.000Z" });
const newer = aNote({ id: "b", updatedAt: "2026-12-02T09:00:00.000Z" });

const failed: NotesState = {
  notes: [newer, older],
  status: "error",
  error: "Could not save the note.",
};

describe("notesReducer", () => {
  it("starts idle with no notes and no error", () => {
    expect(initialNotesState).toStrictEqual({
      notes: [],
      status: "idle",
      error: null,
    });
  });

  it("is loading while notes load, keeping what it has", () => {
    const state = notesReducer(failed, { type: "notesLoading" });

    expect(state).toStrictEqual({ ...failed, status: "loading" });
  });

  it("is saving while a change is stored, keeping what it has", () => {
    const state = notesReducer(failed, { type: "notesSaving" });

    expect(state).toStrictEqual({ ...failed, status: "saving" });
  });

  it("holds loaded notes newest first and clears any error", () => {
    const state = notesReducer(failed, {
      type: "notesLoaded",
      notes: [older, newer],
    });

    expect(state).toStrictEqual({
      notes: [newer, older],
      status: "idle",
      error: null,
    });
  });

  it("adds a created note in date order", () => {
    const created = aNote({ id: "c", updatedAt: "2026-12-03T09:00:00.000Z" });

    const state = notesReducer(
      { ...initialNotesState, notes: [newer, older], status: "saving" },
      { type: "noteCreated", note: created },
    );

    expect(state).toStrictEqual({
      notes: [created, newer, older],
      status: "idle",
      error: null,
    });
  });

  it("replaces an updated note and moves it to the top", () => {
    const updated = {
      ...older,
      title: "Edited",
      updatedAt: "2026-12-03T09:00:00.000Z",
    };

    const state = notesReducer(failed, { type: "noteUpdated", note: updated });

    expect(state).toStrictEqual({
      notes: [updated, newer],
      status: "idle",
      error: null,
    });
  });

  it("drops a deleted note", () => {
    const state = notesReducer(failed, { type: "noteDeleted", id: "b" });

    expect(state).toStrictEqual({
      notes: [older],
      status: "idle",
      error: null,
    });
  });

  it("keeps the notes and shows the message when something fails", () => {
    const state = notesReducer(
      { ...initialNotesState, notes: [newer], status: "saving" },
      { type: "notesFailed", message: "Could not delete the note." },
    );

    expect(state).toStrictEqual({
      notes: [newer],
      status: "error",
      error: "Could not delete the note.",
    });
  });

  it("puts a created note first when it ties with an existing one", () => {
    const created = aNote({ id: "c", updatedAt: newer.updatedAt });

    const state = notesReducer(
      { ...initialNotesState, notes: [newer, older] },
      { type: "noteCreated", note: created },
    );

    expect(state.notes).toStrictEqual([created, newer, older]);
  });

  it("does not bring back a note that is no longer held", () => {
    const deletedMeanwhile = aNote({
      id: "gone",
      updatedAt: "2026-12-03T09:00:00.000Z",
    });

    const state = notesReducer(failed, {
      type: "noteUpdated",
      note: deletedMeanwhile,
    });

    expect(state).toStrictEqual({
      notes: [newer, older],
      status: "idle",
      error: null,
    });
  });

  it("keeps the held note when an update is older than it", () => {
    const stale = { ...newer, title: "Stale", updatedAt: older.updatedAt };

    const state = notesReducer(failed, { type: "noteUpdated", note: stale });

    expect(state).toStrictEqual({
      notes: [newer, older],
      status: "idle",
      error: null,
    });
  });

  it("leaves state alone for an event it does not know", () => {
    const unknown = { type: "notesArchived" } as unknown as NotesEvent;

    expect(notesReducer(failed, unknown)).toBe(failed);
  });
});
