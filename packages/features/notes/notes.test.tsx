import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Notes } from "./Notes";
import { NotesActionsContext, NotesContext } from "./NotesContext";
import {
  fakeActions,
  fakeParent,
  notesState,
  notesWith,
  plansOpen,
} from "./testNotes";

// Saving and deleting have their own files: notes-saving and notes-deleting.

const noNote = { selectedNote: undefined };

describe("Notes", () => {
  it("asks its parent to open a note from the list", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));

    await screen.getByRole("button", { name: "Plans" }).click();

    expect(parent.calls).toStrictEqual([["open", "n2"]]);
  });

  it("marks the selected note in the list", async () => {
    const screen = await render(notesWith(fakeParent(), plansOpen));

    await expect
      .element(screen.getByRole("button", { name: "Plans" }))
      .toHaveAttribute("aria-current", "true");
  });

  it("asks its parent to create a note", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));

    await screen.getByRole("button", { name: "New note" }).click();

    expect(parent.calls).toStrictEqual([["create"]]);
  });

  it("asks the user to select a note when none is selected", async () => {
    const screen = await render(
      notesWith(fakeParent(), { ...noNote, selectedId: null }),
    );

    await expect.element(screen.getByText("Select a note")).toBeVisible();
  });

  it("says so when the selected note does not exist", async () => {
    const screen = await render(
      notesWith(fakeParent(), { ...noNote, selectedId: "gone" }),
    );

    await expect.element(screen.getByText("Note not found")).toBeVisible();
  });

  it("shows that notes are loading until they first load", async () => {
    const screen = await render(
      notesWith(fakeParent(), { ...noNote, ready: false }),
    );

    await expect.element(screen.getByText("Loading notes…")).toBeVisible();
    await expect
      .element(screen.getByText("Note not found"))
      .not.toBeInTheDocument();
  });

  it("explains a failed load instead of saying the note is missing", async () => {
    const screen = await render(
      notesWith(fakeParent(), {
        ...noNote,
        ready: false,
        error: "Could not load your notes.",
      }),
    );

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Could not load your notes.");
    await expect
      .element(screen.getByText("Note not found"))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByText("Loading notes…"))
      .not.toBeInTheDocument();
  });

  it("shows what went wrong", async () => {
    const screen = await render(
      notesWith(fakeParent(), { error: "Could not save the note." }),
    );

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Could not save the note.");
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <NotesActionsContext value={fakeActions(fakeParent())}>
            <Notes />
          </NotesActionsContext>
        </UiProvider>,
      ),
    ).rejects.toThrow("useNotes must be used inside a <NotesContext> provider");
  });

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(
        <UiProvider>
          <NotesContext value={notesState}>
            <Notes />
          </NotesContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useNotesActions must be used inside a <NotesActionsContext> provider",
    );
  });
});
