import { describe, expect, it } from "vitest";
import { deleteNote } from "./deleteNote";
import { drain } from "../system/testPorts";
import { aNote, fakeNotesRepository } from "./testPorts";

describe("deleteNote", () => {
  it("removes the note from storage", async () => {
    const { repository, deleted, stored } = fakeNotesRepository([aNote()]);

    const { result } = await drain(
      deleteNote({ id: "note-1" }, { notes: repository }),
    );

    expect(deleted).toStrictEqual(["note-1"]);
    expect(stored.has("note-1")).toBe(false);
    expect(result).toBe(true);
  });

  it("reports saving, then the deleted ID", async () => {
    const { repository } = fakeNotesRepository([aNote()]);

    const { events } = await drain(
      deleteNote({ id: "note-1" }, { notes: repository }),
    );

    expect(events).toStrictEqual([
      { type: "notesSaving" },
      { type: "noteDeleted", id: "note-1" },
    ]);
  });

  it("reports a failure instead of throwing when storage fails", async () => {
    const { repository } = fakeNotesRepository([aNote()], {
      failing: "everything",
    });

    const { events, result } = await drain(
      deleteNote({ id: "note-1" }, { notes: repository }),
    );

    expect(events).toStrictEqual([
      { type: "notesSaving" },
      { type: "notesFailed", message: "Could not delete the note." },
    ]);
    expect(result).toBe(false);
  });

  it("refuses an empty ID without touching storage", async () => {
    const { repository, deleted } = fakeNotesRepository([aNote()]);

    const { events, result } = await drain(
      deleteNote({ id: "" }, { notes: repository }),
    );

    expect(events).toStrictEqual([
      {
        type: "notesFailed",
        message: "Could not delete the note because its ID is invalid.",
      },
    ]);
    expect(result).toBe(false);
    expect(deleted).toStrictEqual([]);
  });
});
