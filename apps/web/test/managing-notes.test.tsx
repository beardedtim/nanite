import { createInMemoryNotesRepository } from "@nanite/adapters";
import type { Note } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import {
  deleteDialog,
  groceries,
  plans,
  settled,
  okValue,
} from "./notesFixtures";
import { renderApp } from "./renderApp";

describe("managing notes", () => {
  it("creates a note and opens it", async () => {
    const { screen, url, notes } = await renderApp({ path: "/notes" });

    await screen.getByRole("button", { name: "New note" }).click();

    await expect.poll(url).toBe("/notes/note-1");
    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("");
    await expect
      .element(screen.getByRole("button", { name: "Untitled" }))
      .toHaveAttribute("aria-current", "true");
    expect(okValue(await notes.get("note-1"))).toMatchObject({
      title: "",
      body: "",
    });
  });

  it("gives a new note a fresh ID when the app opens again", async () => {
    const first = await renderApp({ path: "/notes" });
    await first.screen.getByRole("button", { name: "New note" }).click();
    await expect.poll(first.url).toBe("/notes/note-1");
    await first.screen.unmount();

    const { screen, url, notes } = await renderApp({
      path: "/notes",
      notes: first.notes,
    });
    await screen.getByRole("button", { name: "New note" }).click();

    await expect.poll(url).not.toBe("/notes");
    expect(url()).not.toBe("/notes/note-1");
    expect(okValue(await notes.list())).toHaveLength(2);
  });

  it("saves edits to the title and body, and shows them when the app opens again", async () => {
    const notes = createInMemoryNotesRepository([plans]);
    const first = await renderApp({ path: "/notes/n2", notes });

    await first.screen.getByRole("textbox", { name: "Title" }).fill("Trip");
    await first.screen.getByRole("textbox", { name: "Body" }).click();
    await userEvent.keyboard("Pack bags");

    await expect
      .poll(async () => okValue(await notes.get("n2")), settled)
      .toMatchObject({ title: "Trip", body: "Pack bags" });
    await first.screen.unmount();

    const { screen } = await renderApp({ path: "/notes/n2", notes });

    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Trip");
    await expect
      .element(screen.getByRole("textbox", { name: "Body" }))
      .toHaveTextContent("Pack bags");
    await expect
      .element(screen.getByRole("button", { name: "Trip" }))
      .toBeVisible();
  });

  it("deletes a note once the user confirms", async () => {
    const { screen, url, notes, history } = await renderApp({
      path: "/notes/n1",
      notes: createInMemoryNotesRepository([groceries, plans]),
    });

    await screen.getByRole("button", { name: "Delete" }).click();
    await deleteDialog.getByRole("button", { name: "Delete" }).click();

    await expect.poll(url).toBe("/notes");
    await expect
      .element(screen.getByRole("button", { name: "Groceries" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Plans" }))
      .toBeVisible();
    expect(okValue(await notes.get("n1"))).toBeUndefined();
    expect(okValue(await notes.get("n2"))).toStrictEqual(plans);
    // The deleted note's entry is replaced, so Back does not return to it.
    expect(history()).toStrictEqual(["/notes"]);
  });

  it("opens a note from its URL", async () => {
    const { screen } = await renderApp({
      path: "/notes/n1",
      notes: createInMemoryNotesRepository([groceries, plans]),
    });

    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Groceries");
    await expect
      .element(screen.getByRole("textbox", { name: "Body" }))
      .toHaveTextContent("Milk");
    await expect
      .element(screen.getByRole("button", { name: "Groceries" }))
      .toHaveAttribute("aria-current", "true");
    await expect
      .element(
        screen
          .getByRole("navigation", { name: "Primary" })
          .getByRole("link", { name: "Notes" }),
      )
      .toHaveAttribute("aria-current", "page");
  });

  it("opens another note from the list", async () => {
    const { screen, url } = await renderApp({
      path: "/notes/n1",
      notes: createInMemoryNotesRepository([groceries, plans]),
    });

    await screen.getByRole("button", { name: "Plans" }).click();

    await expect.poll(url).toBe("/notes/n2");
    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Plans");
  });

  it("adds no history when the user picks the note already open", async () => {
    const { screen, history } = await renderApp({
      path: "/notes/n1",
      notes: createInMemoryNotesRepository([groceries, plans]),
    });

    await screen.getByRole("button", { name: "Groceries" }).click();

    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Groceries");
    expect(history()).toStrictEqual(["/notes/n1"]);
  });

  it("opens a note whose ID looks like an escape sequence", async () => {
    const escaped: Note = { ...plans, id: "a%41", title: "Escaped" };
    const notes = createInMemoryNotesRepository([groceries, escaped]);
    const first = await renderApp({ path: "/notes", notes });

    await first.screen.getByRole("button", { name: "Escaped" }).click();

    await expect.poll(first.url).toBe("/notes/a%2541");
    await expect
      .element(first.screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Escaped");
    await first.screen.unmount();

    const { screen } = await renderApp({ path: "/notes/a%2541", notes });

    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Escaped");
  });

  it("says so when the URL names a note that does not exist", async () => {
    const { screen } = await renderApp({
      path: "/notes/missing",
      notes: createInMemoryNotesRepository([groceries]),
    });

    await expect.element(screen.getByText("Note not found")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Groceries" }))
      .toBeVisible();
  });
});
