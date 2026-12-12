import { createInMemoryNotesRepository } from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import {
  brokenRepository,
  failingFirstList,
  groceries,
  refusingSaves,
  settled,
  okValue,
} from "./notesFixtures";
import { renderApp } from "./renderApp";

describe("when notes storage fails", () => {
  it("loads the notes again before creating one after a failed load", async () => {
    const { screen, url } = await renderApp({
      path: "/notes",
      notes: failingFirstList(createInMemoryNotesRepository([groceries])),
    });
    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Could not load your notes.");

    await screen.getByRole("button", { name: "New note" }).click();

    await expect.poll(url).toBe("/notes/note-1");
    await expect
      .element(screen.getByRole("button", { name: "Groceries" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Untitled" }))
      .toBeVisible();
    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
  });

  it("tells the user when the notes cannot be loaded", async () => {
    const { screen } = await renderApp({
      path: "/notes/n1",
      notes: brokenRepository,
    });

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Could not load your notes.");
    // Nothing loaded, so the app cannot know the note is missing.
    await expect
      .element(screen.getByText("Note not found"))
      .not.toBeInTheDocument();
  });

  it("tells the user when an edit cannot be saved", async () => {
    const notes = createInMemoryNotesRepository([groceries]);
    const { screen } = await renderApp({
      path: "/notes/n1",
      notes: refusingSaves(notes),
    });

    await screen.getByRole("textbox", { name: "Title" }).fill("Shopping");

    await expect
      .element(screen.getByRole("status"), settled)
      .toHaveTextContent("Not saved");
    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Could not save the note.");
    // The edit stays on screen, so the user does not lose it.
    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Shopping");
    expect(okValue(await notes.get("n1"))).toStrictEqual(groceries);
  });

  it("still tells the user about a failed save after they leave the notes", async () => {
    const notes = createInMemoryNotesRepository([groceries]);
    const { screen } = await renderApp({
      path: "/notes/n1",
      notes: refusingSaves(notes),
    });
    const nav = screen.getByRole("navigation", { name: "Primary" });

    await screen.getByRole("textbox", { name: "Title" }).fill("Shopping");
    // Leaving saves the waiting edit at once; the save fails off-screen.
    await nav.getByRole("link", { name: "About" }).click();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "About" }))
      .toBeVisible();
    await nav.getByRole("link", { name: "Notes" }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Could not save the note.");
    expect(okValue(await notes.get("n1"))).toStrictEqual(groceries);
  });
});
