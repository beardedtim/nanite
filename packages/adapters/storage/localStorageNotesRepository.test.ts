import { ok } from "@nanite/lib";
import { afterEach, describe, expect, it } from "vitest";
import {
  aNote,
  describeNotesRepository,
  okValue,
} from "../shared/notesRepositorySuite";
import { createLocalStorageNotesRepository } from "./localStorageNotesRepository";

const notJson = /"nanite:notes:a" is not valid JSON/u;
const wrongVersion = /"nanite:notes:a" is not in a format[\s\S]*version/u;
const malformed = /"nanite:notes:a" is not in a format[\s\S]*note\.title/u;
const emptyPrefix = /prefix must not be empty/u;
const misplaced = /"nanite:notes:a" holds note "b" instead/u;
const insecure = /insecure/u;

// What no real Storage returns from `key()`: reading it as text is a bug.
const keyThatIsNotText = 7 as unknown as string;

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
    await okValue(freshRepository().save(note));

    const nextVisit = createLocalStorageNotesRepository();

    await expect(nextVisit.list()).resolves.toStrictEqual(ok([note]));
  });

  it("stores each note under nanite:notes:<id> as version 1", async () => {
    const note = aNote({ id: "a" });

    await okValue(freshRepository().save(note));

    expect(storedEntry("nanite:notes:a")).toStrictEqual({ version: 1, note });
  });

  it("uses the storage and prefix it is given", async () => {
    const note = aNote({ id: "a" });
    await okValue(
      createLocalStorageNotesRepository({
        storage: sessionStorage,
        prefix: "other/",
      }).save(note),
    );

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

    await okValue(repository.save(note));

    await expect(repository.list()).resolves.toStrictEqual(ok([note]));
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

    await okValue(repository.save(aNote({ id: "b" })));
    await okValue(repository.delete("c"));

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
    const read = await okValue(repository.get("a"));
    await okValue(
      repository.save({
        ...aNote({ id: "a" }),
        ...read,
        title: "Edited",
      }),
    );

    expect(storedEntry("nanite:notes:a")).toMatchObject({
      note: { title: "Edited", pinned: true },
    });
  });

  it("refuses an empty prefix", () => {
    expect(() => createLocalStorageNotesRepository({ prefix: "" })).toThrow(
      emptyPrefix,
    );
  });

  it("reports every call as unavailable when storage is blocked", async () => {
    const repository = createLocalStorageNotesRepository({
      storage: blockedStorage,
    });
    const unavailable = {
      ok: false,
      error: { kind: "unavailable", detail: expect.stringMatching(insecure) },
    };

    await expect(repository.list()).resolves.toStrictEqual(unavailable);
    await expect(repository.get("a")).resolves.toStrictEqual(unavailable);
    await expect(repository.save(aNote())).resolves.toStrictEqual(unavailable);
    await expect(repository.delete("a")).resolves.toStrictEqual(unavailable);
  });

  // Only Storage calls count as storage failing. A throw from this adapter's
  // own code is a bug, so it must reject rather than read as an outage.
  it("rejects instead of reporting an outage when its own code fails", async () => {
    const repository = createLocalStorageNotesRepository({
      storage: {
        length: 1,
        clear: blocked,
        getItem: blocked,
        key: () => keyThatIsNotText,
        removeItem: blocked,
        setItem: blocked,
      },
    });

    await expect(repository.list()).rejects.toThrow(TypeError);
  });

  it("rejects instead of reporting an outage when a note cannot be written as JSON", async () => {
    const repository = freshRepository();
    // The schema keeps fields it does not know; JSON cannot hold a BigInt.
    const unserialisable = { ...aNote({ id: "a" }), extra: 1n };

    await expect(repository.save(unserialisable)).rejects.toThrow(TypeError);
    expect(localStorage.getItem("nanite:notes:a")).toBeNull();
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
      await okValue(repository.save(fine));
      localStorage.setItem("nanite:notes:a", stored);

      await expect(repository.list()).resolves.toStrictEqual(ok([fine]));
      expect(localStorage.getItem("nanite:notes:a")).toBe(stored);
    });

    it("reports getting it as unreadable, naming its key", async () => {
      const repository = freshRepository();
      localStorage.setItem("nanite:notes:a", stored);

      await expect(repository.get("a")).resolves.toStrictEqual({
        ok: false,
        error: { kind: "unreadable", detail: expect.stringMatching(message) },
      });
    });

    it("refuses to save over it and leaves it as it was", async () => {
      const repository = freshRepository();
      localStorage.setItem("nanite:notes:a", stored);

      await expect(repository.save(aNote({ id: "a" }))).resolves.toStrictEqual({
        ok: false,
        error: { kind: "unreadable", detail: expect.stringMatching(message) },
      });
      expect(localStorage.getItem("nanite:notes:a")).toBe(stored);
    });
  });
});
