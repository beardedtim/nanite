import { describe, expect, it } from "vitest";
import { drain, fixedClock, sequentialIds } from "../system/testPorts";
import { createNote } from "./createNote";
import { deleteNote } from "./deleteNote";
import type { NotesEvent } from "./events";
import { loadNotes } from "./loadNotes";
import { unexpectedNotesFailure } from "./reportingFailures";
import {
  aNote,
  fakeNotesRepository,
  throwingNotesRepository,
} from "./testPorts";
import { updateNote } from "./updateNote";

function portsWithOneNote() {
  const { repository } = fakeNotesRepository([aNote()]);
  return { notes: repository, clock: fixedClock(), ids: sequentialIds("note") };
}

describe.each([
  [
    "loadNotes",
    () => loadNotes({}, portsWithOneNote()),
    unexpectedNotesFailure,
    undefined,
  ],
  [
    "createNote",
    () => createNote({}, portsWithOneNote()),
    unexpectedNotesFailure,
    undefined,
  ],
  [
    "updateNote",
    () =>
      updateNote({ id: "note-1", title: "New", body: "" }, portsWithOneNote()),
    unexpectedNotesFailure,
    undefined,
  ],
  [
    "deleteNote",
    () => deleteNote({ id: "note-1" }, portsWithOneNote()),
    unexpectedNotesFailure,
    false,
  ],
])("%s", (_name, start, message, fallback) => {
  it("reports a failure instead of throwing when something goes wrong after its first event", async () => {
    const generator = start();
    await generator.next();

    const failed = await generator.throw(new Error("boom"));

    expect(failed).toStrictEqual({
      done: false,
      value: { type: "notesFailed", message } satisfies NotesEvent,
    });
    expect(await generator.next()).toStrictEqual({
      done: true,
      value: fallback,
    });
  });
});

// A repository that throws is a bug, not storage failing: the safety net
// reports it, and the use-case still returns its fallback.
const throwingPorts = {
  notes: throwingNotesRepository,
  clock: fixedClock(),
  ids: sequentialIds("note"),
};

describe.each([
  ["loadNotes", () => loadNotes({}, throwingPorts), undefined],
  ["createNote", () => createNote({}, throwingPorts), undefined],
  [
    "updateNote",
    () => updateNote({ id: "note-1", title: "New", body: "" }, throwingPorts),
    undefined,
  ],
  ["deleteNote", () => deleteNote({ id: "note-1" }, throwingPorts), false],
])("%s on a repository that throws", (_name, start, fallback) => {
  it("reports the unexpected failure last and returns its fallback", async () => {
    const { events, result } = await drain<NotesEvent, unknown>(start());

    expect(events.at(-1)).toStrictEqual({
      type: "notesFailed",
      message: unexpectedNotesFailure,
    });
    expect(result).toStrictEqual(fallback);
  });
});

describe("reportingFailures", () => {
  it("keeps its fallback when something goes wrong after the failure is reported", async () => {
    const generator = createNote({}, portsWithOneNote());
    await generator.next();
    await generator.throw(new Error("boom"));

    expect(await generator.throw(new Error("again"))).toStrictEqual({
      done: true,
      value: undefined,
    });
  });
});
