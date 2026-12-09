import { afterEach, describe, expect, it } from "vitest";
import { createLocalStorageNotesRepository } from "./localStorageNotesRepository";
import { aNote, describeNotesRepository } from "../shared/notesRepositorySuite";

const notJson = /not valid JSON/u;
const wrongVersion = /version/u;
const malformed = /not in a format this app reads/u;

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
  length: 0,
  clear: blocked,
  getItem: blocked,
  key: blocked,
  removeItem: blocked,
  setItem: blocked,
};

describeNotesRepository("localStorage", freshRepository);

describe("createLocalStorageNotesRepository", () => {
  it("keeps notes for a later visit", async () => {
    const note = aNote();
    await freshRepository().save(note);

    const nextVisit = createLocalStorageNotesRepository();

    await expect(nextVisit.list()).resolves.toStrictEqual([note]);
  });

  it("stores notes under nanite:notes as version 1", async () => {
    const note = aNote();

    await freshRepository().save(note);

    expect(
      JSON.parse(localStorage.getItem("nanite:notes") ?? ""),
    ).toStrictEqual({ version: 1, notes: [note] });
  });

  it("uses the storage and key it is given", async () => {
    const note = aNote();
    await createLocalStorageNotesRepository({
      storage: sessionStorage,
      key: "other",
    }).save(note);

    expect(JSON.parse(sessionStorage.getItem("other") ?? "")).toStrictEqual({
      version: 1,
      notes: [note],
    });
    expect(localStorage.getItem("nanite:notes")).toBeNull();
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

  it("keeps fields it does not know on other notes when saving", async () => {
    const fromNewerVersion = { ...aNote({ id: "a" }), pinned: true };
    localStorage.setItem(
      "nanite:notes",
      JSON.stringify({ version: 1, notes: [fromNewerVersion] }),
    );
    const added = aNote({ id: "b" });

    await createLocalStorageNotesRepository().save(added);

    expect(
      JSON.parse(localStorage.getItem("nanite:notes") ?? ""),
    ).toStrictEqual({ version: 1, notes: [fromNewerVersion, added] });
  });

  describe.each([
    ["is not JSON", "{not json", notJson],
    [
      "has another version",
      JSON.stringify({ version: 2, notes: [] }),
      wrongVersion,
    ],
    [
      "holds a malformed note",
      JSON.stringify({ version: 1, notes: [{ id: "a" }] }),
      malformed,
    ],
  ])("when stored data %s", (_case, stored, message) => {
    it("rejects reads with a clear error", async () => {
      const repository = freshRepository();
      localStorage.setItem("nanite:notes", stored);

      await expect(repository.list()).rejects.toThrow(message);
      await expect(repository.get("a")).rejects.toThrow(message);
    });

    it("rejects writes and leaves the stored data as it was", async () => {
      const repository = freshRepository();
      localStorage.setItem("nanite:notes", stored);

      await expect(repository.save(aNote())).rejects.toThrow(message);
      await expect(repository.delete("a")).rejects.toThrow(message);
      expect(localStorage.getItem("nanite:notes")).toBe(stored);
    });
  });
});
