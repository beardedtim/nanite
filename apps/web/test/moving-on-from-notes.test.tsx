import { createInMemoryNotesRepository } from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import {
  deleteDialog,
  groceries,
  holdingSaves,
  plans,
  recordingLists,
  settled,
  okValue,
} from "./notesFixtures";
import { renderApp } from "./renderApp";

describe("moving on from notes", () => {
  it("leaves the user where they went if they move on while a new note waits", async () => {
    const notes = createInMemoryNotesRepository();
    const { repository, held, release } = holdingSaves(notes);
    const { screen, history } = await renderApp({
      path: "/notes",
      notes: repository,
    });
    const nav = screen.getByRole("navigation", { name: "Primary" });

    await screen.getByRole("button", { name: "New note" }).click();
    await expect.poll(() => held.length).toBe(1);
    await nav.getByRole("link", { name: "About" }).click();
    release();

    await expect
      .poll(async () => okValue(await notes.get("note-1")))
      .toBeDefined();
    await nav.getByRole("link", { name: "Notes" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Untitled" }))
      .toBeVisible();
    expect(history()).toStrictEqual(["/notes", "/about", "/notes"]);
  });

  it("leaves the user on the note they opened while a new note waits", async () => {
    const notes = createInMemoryNotesRepository([groceries, plans]);
    const { repository, held, release } = holdingSaves(notes);
    const { screen, history } = await renderApp({
      path: "/notes",
      notes: repository,
    });

    await screen.getByRole("button", { name: "New note" }).click();
    await expect.poll(() => held.length).toBe(1);
    await screen.getByRole("button", { name: "Groceries" }).click();
    release();

    await expect
      .poll(async () => okValue(await notes.get("note-1")))
      .toBeDefined();
    await expect
      .element(screen.getByRole("button", { name: "Untitled" }))
      .toBeVisible();
    // A later click lands after the create has settled, so any navigation
    // it made would show in the history before this one.
    await screen.getByRole("button", { name: "Plans" }).click();
    await expect
      .poll(history)
      .toStrictEqual(["/notes", "/notes/n1", "/notes/n2"]);
  });

  it("leaves the user where they went if they move on while a delete waits", async () => {
    const notes = createInMemoryNotesRepository([groceries]);
    const { repository, held, release } = holdingSaves(notes);
    const { screen, history } = await renderApp({
      path: "/notes/n1",
      notes: repository,
    });
    const nav = screen.getByRole("navigation", { name: "Primary" });

    await screen.getByRole("textbox", { name: "Title" }).fill("Shopping");
    await expect.poll(() => held.length, settled).toBe(1);
    await screen.getByRole("button", { name: "Delete" }).click();
    await deleteDialog.getByRole("button", { name: "Delete" }).click();
    await nav.getByRole("link", { name: "About" }).click();
    release();

    await expect
      .poll(async () => okValue(await notes.get("n1")))
      .toBeUndefined();
    await nav.getByRole("link", { name: "Notes" }).click();

    await expect.element(screen.getByText("No notes yet")).toBeVisible();
    expect(history()).toStrictEqual(["/notes/n1", "/about", "/notes"]);
  });

  it("keeps the notes loaded while the user visits another page", async () => {
    const lists: string[] = [];
    const { screen } = await renderApp({
      path: "/notes",
      notes: recordingLists(createInMemoryNotesRepository([groceries]), lists),
    });
    const nav = screen.getByRole("navigation", { name: "Primary" });
    await expect
      .element(screen.getByRole("button", { name: "Groceries" }))
      .toBeVisible();

    await nav.getByRole("link", { name: "About" }).click();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "About" }))
      .toBeVisible();
    await nav.getByRole("link", { name: "Notes" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Groceries" }))
      .toBeVisible();
    expect(lists).toStrictEqual(["list"]);
  });
});
