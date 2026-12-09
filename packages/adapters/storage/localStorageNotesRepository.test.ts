import { afterEach, describe, expect, it } from "vitest";
import { aNote, describeNotesRepository } from "../shared/notesRepositorySuite";
import { createLocalStorageNotesRepository } from "./localStorageNotesRepository";

const notJson = /"nanite:notes:a" is not valid JSON/u;
const wrongVersion = /"nanite:notes:a" is not in a format[\s\S]*version/u;
const malformed = /"nanite:notes:a" is not in a format[\s\S]*note\.title/u;
const emptyPrefix = /prefix must not be empty/u;
const misplaced = /"nanite:notes:a" holds note "b" instead/u;

// Tests share the page's localStorage, so each one starts from a clean slate.
function freshRepository() {
  localStorage.clear();
  return createLocalStorageNotesRepository();
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

function blocked(): never {
  throw new DOMException("The operation is insecure.", "SecurityError");
}

// Storage the browser refuses to open, as when site data is blocked.
const blockedStorage: Storage = {
  get length(): number {
    return blocked();
  },
  clear: blocked,
  getItem: blocked,
  key: blocked,
  removeItem: blocked,
  setItem: blocked,
};

function storedEntry(key: string): unknown {
  return JSON.parse(localStorage.getItem(key) ?? "");
}

describeNotesRepository("localStorage", freshRepository);

describe("createLocalStorageNotesRepository", () => {
  it("keeps notes for a later visit", async () => {
    const note = aNote();
    await freshRepository().save(note);

    const nextVisit = createLocalStorageNotesRepository();

    await expect(nextVisit.list()).resolves.toStrictEqual([note]);
  });

  it("stores each note under nanite:notes:<id> as version 1", async () => {
    const note = aNote({ id: "a" });

    await freshRepository().save(note);

    expect(storedEntry("nanite:notes:a")).toStrictEqual({ version: 1, note });
  });

  it("uses the storage and prefix it is given", async () => {
    const note = aNote({ id: "a" });
    await createLocalStorageNotesRepository({
      storage: sessionStorage,
      prefix: "other/",
    }).save(note);

    expect(JSON.parse(sessionStorage.getItem("other/a") ?? "")).toStrictEqual({
      version: 1,
      note,
    });
    expect(localStorage).toHaveLength(0);
  });

  it("ignores keys that do not start with the prefix", async () => {
    const repository = freshRepository();
    localStorage.setItem("theme", "dark");
    localStorage.setItem("nanite:settings", "{not json");
    const note = aNote();

    await repository.save(note);

    await expect(repository.list()).resolves.toStrictEqual([note]);
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("leaves other notes' stored entries exactly as they were when saving", async () => {
    const repository = freshRepository();
    const other = JSON.stringify(
      { version: 1, note: aNote({ id: "a" }) },
      null,
      2,
    );
    localStorage.setItem("nanite:notes:a", other);

    await repository.save(aNote({ id: "b" }));
    await repository.delete("c");

    expect(localStorage.getItem("nanite:notes:a")).toBe(other);
  });

  it("keeps fields it does not know when a note is read and saved back", async () => {
    const repository = freshRepository();
    localStorage.setItem(
      "nanite:notes:a",
      JSON.stringify({
        version: 1,
        note: { ...aNote({ id: "a" }), pinned: true },
      }),
    );

    // As the app does: spread what it read, then apply the edit.
    const read = await repository.get("a");
    await repository.save({
      ...aNote({ id: "a" }),
      ...read,
      title: "Edited",
    });

    expect(storedEntry("nanite:notes:a")).toMatchObject({
      note: { title: "Edited", pinned: true },
    });
  });

  it("refuses an empty prefix", () => {
    expect(() => createLocalStorageNotesRepository({ prefix: "" })).toThrow(
      emptyPrefix,
    );
  });

  it("rejects every call when storage is blocked", async () => {
    const repository = createLocalStorageNotesRepository({
      storage: blockedStorage,
    });

    await expect(repository.list()).rejects.toThrow("insecure");
    await expect(repository.get("a")).rejects.toThrow("insecure");
    await expect(repository.save(aNote())).rejects.toThrow("insecure");
    await expect(repository.delete("a")).rejects.toThrow("insecure");
  });

  describe.each([
    ["is not JSON", "{not json", notJson],
    [
      "has another version",
      JSON.stringify({ version: 2, note: aNote({ id: "a" }) }),
      wrongVersion,
    ],
    [
      "holds a malformed note",
      JSON.stringify({ version: 1, note: { id: "a" } }),
      malformed,
    ],
    [
      "holds a different note",
      JSON.stringify({ version: 1, note: aNote({ id: "b" }) }),
      misplaced,
    ],
  ])("when a stored entry %s", (_case, stored, message) => {
    it("lists the notes it can read and leaves it in storage", async () => {
      const repository = freshRepository();
      const fine = aNote({ id: "b" });
      await repository.save(fine);
      localStorage.setItem("nanite:notes:a", stored);

      await expect(repository.list()).resolves.toStrictEqual([fine]);
      expect(localStorage.getItem("nanite:notes:a")).toBe(stored);
    });

    it("rejects getting it with an error naming its key", async () => {
      const repository = freshRepository();
      localStorage.setItem("nanite:notes:a", stored);

      await expect(repository.get("a")).rejects.toThrow(message);
    });

    it("refuses to save over it and leaves it as it was", async () => {
      const repository = freshRepository();
      localStorage.setItem("nanite:notes:a", stored);

      await expect(repository.save(aNote({ id: "a" }))).rejects.toThrow(
        message,
      );
      expect(localStorage.getItem("nanite:notes:a")).toBe(stored);
    });
  });
});
