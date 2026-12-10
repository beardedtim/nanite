import type { Note, NotesRepository } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";

const cannotBeSaved = /cannot be saved/u;

// Lowercase UUIDv7s, as `randomIds` draws them: the API accepts no other ID.
// "missing" stays a plain word, since an ID that is not a UUID must also find
// nothing.
const noteA = "019b0a3e-6f1c-7a2b-8c3d-4e5f60718293";
const noteB = "019b0a3e-7000-7a2b-8c3d-4e5f60718294";

// The port promises no order, so compare listings sorted by ID.
function byId(notes: readonly Note[]): readonly Note[] {
  return notes.toSorted((a, b) => a.id.localeCompare(b.id));
}

/**
 * The behaviour every `NotesRepository` must share. Run against the real
 * adapter and the in-memory fake, so app tests on the fake hold for the app.
 * `create` must return (or resolve to) an empty repository that no other
 * test touches.
 */
export function describeNotesRepository(
  name: string,
  create: () => NotesRepository | Promise<NotesRepository>,
): void {
  describe(`${name} (NotesRepository)`, () => {
    it("lists nothing before any note is saved", async () => {
      await expect((await create()).list()).resolves.toStrictEqual([]);
    });

    it("gives back a saved note by its ID", async () => {
      const repository = await create();
      const note = aNote();

      await repository.save(note);

      await expect(repository.get(note.id)).resolves.toStrictEqual(note);
    });

    it("lists every saved note", async () => {
      const repository = await create();
      const first = aNote({ id: noteA });
      const second = aNote({ id: noteB, title: "Ideas" });

      await repository.save(first);
      await repository.save(second);

      expect(byId(await repository.list())).toStrictEqual([first, second]);
    });

    it("finds nothing for an unknown ID", async () => {
      const repository = await create();
      await repository.save(aNote({ id: noteA }));

      await expect(repository.get("missing")).resolves.toBeUndefined();
    });

    it("replaces the note with the same ID instead of adding another", async () => {
      const repository = await create();
      await repository.save(aNote({ id: noteA, title: "Draft" }));
      const edited = aNote({
        id: noteA,
        title: "Final",
        updatedAt: "2026-12-02T09:00:00.000Z",
      });

      await repository.save(edited);

      await expect(repository.list()).resolves.toStrictEqual([edited]);
    });

    it("deletes only the note with the given ID", async () => {
      const repository = await create();
      const kept = aNote({ id: noteA });
      await repository.save(kept);
      await repository.save(aNote({ id: noteB }));

      await repository.delete(noteB);

      await expect(repository.list()).resolves.toStrictEqual([kept]);
      await expect(repository.get(noteB)).resolves.toBeUndefined();
    });

    it("treats deleting an unknown ID as done", async () => {
      const repository = await create();
      const kept = aNote();
      await repository.save(kept);

      await expect(repository.delete("missing")).resolves.toBeUndefined();
      await expect(repository.list()).resolves.toStrictEqual([kept]);
    });

    it.each([
      ["without an ID", { id: "" }],
      ["with a timestamp that is not ISO 8601", { updatedAt: "yesterday" }],
    ])(
      "refuses to save a note %s and keeps what was stored",
      async (_case, bad) => {
        const repository = await create();
        const kept = aNote({ id: noteA });
        await repository.save(kept);

        await expect(repository.save(aNote(bad))).rejects.toThrow(
          cannotBeSaved,
        );
        await expect(repository.list()).resolves.toStrictEqual([kept]);
      },
    );

    it("keeps a note as it was saved when the caller later changes it", async () => {
      const repository = await create();
      const note = { ...aNote({ title: "Saved" }) };
      await repository.save(note);

      note.title = "Changed afterwards";

      await expect(repository.get(note.id)).resolves.toMatchObject({
        title: "Saved",
      });
    });

    it("keeps its notes as stored when a caller changes one it read", async () => {
      const repository = await create();
      const note = aNote({ title: "Saved" });
      await repository.save(note);

      const [listed] = await repository.list();
      const got = await repository.get(note.id);
      Reflect.set(listed ?? {}, "title", "Changed via list");
      Reflect.set(got ?? {}, "title", "Changed via get");

      await expect(repository.get(note.id)).resolves.toStrictEqual(note);
    });

    it("shares no part of a stored note with callers, nested fields included", async () => {
      const repository = await create();
      const tags = ["work"];
      const note = { ...aNote(), extra: { tags } };
      await repository.save(note);

      tags.push("added after saving");
      const got = await repository.get(note.id);
      Reflect.set(got ?? {}, "extra", { tags: ["changed after reading"] });

      await expect(repository.get(note.id)).resolves.toMatchObject({
        extra: { tags: ["work"] },
      });
    });
  });
}

export function aNote(overrides: Partial<Note> = {}): Note {
  return {
    id: noteA,
    title: "Groceries",
    body: "- milk",
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-01T09:00:00.000Z",
    ...overrides,
  };
}
