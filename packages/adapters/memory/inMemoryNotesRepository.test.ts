import { describe, expect, it } from "vitest";
import { aNote, describeNotesRepository } from "../shared/notesRepositorySuite";
import { createInMemoryNotesRepository } from "./inMemoryNotesRepository";

describeNotesRepository("in-memory", () => createInMemoryNotesRepository());

describe("createInMemoryNotesRepository", () => {
  it("starts with the notes it is seeded with", async () => {
    const note = aNote();

    const repository = createInMemoryNotesRepository([note]);

    await expect(repository.list()).resolves.toStrictEqual([note]);
  });
});
