import { createInMemoryNotesRepository } from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import { brokenRepository, failingFirstList, groceries } from "./notesFixtures";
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
});
