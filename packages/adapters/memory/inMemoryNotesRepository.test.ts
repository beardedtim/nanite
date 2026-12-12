import { ok } from "@nanite/lib";
import { describe, expect, it } from "vitest";
import { aNote, describeNotesRepository } from "../shared/notesRepositorySuite";
import { createInMemoryNotesRepository } from "./inMemoryNotesRepository";

const cannotBeSaved = /cannot be saved/u;

describeNotesRepository("in-memory", () => createInMemoryNotesRepository());

describe("createInMemoryNotesRepository", () => {
  it("starts with the notes it is seeded with", async () => {
    const note = aNote();

    const repository = createInMemoryNotesRepository([note]);

    await expect(repository.list()).resolves.toStrictEqual(ok([note]));
  });

  it("refuses an invalid seed note", () => {
    expect(() => createInMemoryNotesRepository([aNote({ id: "" })])).toThrow(
      cannotBeSaved,
    );
  });
});
