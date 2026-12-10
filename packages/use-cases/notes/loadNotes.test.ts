import { describe, expect, it } from "vitest";
import { loadNotes } from "./loadNotes";
import { drain } from "../system/testPorts";
import { aNote, fakeNotesRepository } from "./testPorts";

describe("loadNotes", () => {
  it("reports loading, then every stored note, and returns them", async () => {
    const note = aNote();
    const { repository } = fakeNotesRepository([note]);

    const { events, result } = await drain(
      loadNotes({}, { notes: repository }),
    );

    expect(events).toStrictEqual([
      { type: "notesLoading" },
      { type: "notesLoaded", notes: [note] },
    ]);
    expect(result).toStrictEqual([note]);
  });

  it("loads an empty list when nothing is stored", async () => {
    const { repository } = fakeNotesRepository();

    const { events, result } = await drain(
      loadNotes({}, { notes: repository }),
    );

    expect(events).toContainEqual({ type: "notesLoaded", notes: [] });
    expect(result).toStrictEqual([]);
  });

  it("reports a failure instead of throwing when storage fails", async () => {
    const { repository } = fakeNotesRepository([aNote()], {
      failing: "everything",
    });

    const { events, result } = await drain(
      loadNotes({}, { notes: repository }),
    );

    expect(events).toStrictEqual([
      { type: "notesLoading" },
      { type: "notesFailed", message: "Could not load your notes." },
    ]);
    expect(result).toBeUndefined();
  });
});
