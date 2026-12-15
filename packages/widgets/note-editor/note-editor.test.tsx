import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  FakeNoteEditorParent,
  type FakeNoteEditorParentProps,
  type NoteEditorCall,
} from "./FakeNoteEditorParent";
import { NoteEditor } from "./NoteEditor";
import {
  NoteEditorActionsContext,
  NoteEditorContext,
} from "./NoteEditorContext";

const groceries = {
  id: "n1",
  title: "Groceries",
  body: "# Shopping\n\nMilk",
};

/** The editor for a note, with its parent faked one level up. */
function editorWith({
  calls = [],
  note = groceries,
  status = "saved",
}: Partial<FakeNoteEditorParentProps>) {
  return (
    <UiProvider>
      <FakeNoteEditorParent calls={calls} note={note} status={status} />
    </UiProvider>
  );
}

const noop = () => undefined;

// Chakra portals the dialog into document.body, outside the render container.
const dialog = page.getByRole("alertdialog", { name: "Delete this note?" });

describe("NoteEditor", () => {
  it("shows the note's title and body", async () => {
    const screen = await render(editorWith({}));

    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Groceries");
    const body = screen.getByRole("textbox", { name: "Body" });
    await expect
      .element(body.getByRole("heading", { name: "Shopping" }))
      .toBeVisible();
    await expect.element(body.getByText("Milk")).toBeVisible();
  });

  it("shows a placeholder for an empty title", async () => {
    const screen = await render(
      editorWith({ note: { id: "n2", title: "", body: "" } }),
    );

    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveAttribute("placeholder", "Untitled");
  });

  it("asks its parent to change the title as the user types", async () => {
    const calls: NoteEditorCall[] = [];
    const screen = await render(
      editorWith({ calls, note: { id: "n2", title: "", body: "" } }),
    );

    const title = screen.getByRole("textbox", { name: "Title" });

    await title.click();
    await userEvent.keyboard("Plans");

    await expect.element(title).toHaveValue("Plans");
    expect(calls.at(-1)).toStrictEqual(["change", { title: "Plans" }]);
  });

  it("asks its parent to change the body, as Markdown", async () => {
    const calls: NoteEditorCall[] = [];
    const screen = await render(
      editorWith({ calls, note: { id: "n2", title: "", body: "" } }),
    );

    await screen.getByRole("textbox", { name: "Body" }).click();
    await userEvent.keyboard("Buy {Control>}b{/Control}milk");

    await expect
      .poll(() => calls.at(-1))
      .toStrictEqual(["change", { body: "Buy **milk**" }]);
  });

  it.each([
    ["saving", "Saving…"],
    ["saved", "Saved"],
    ["error", "Not saved"],
  ] as const)("announces the %s status as %j", async (status, text) => {
    const screen = await render(editorWith({ status }));

    await expect.element(screen.getByRole("status")).toHaveTextContent(text);
  });

  it("asks its parent to remove the note once the user confirms", async () => {
    const calls: NoteEditorCall[] = [];
    const screen = await render(editorWith({ calls }));

    await screen.getByRole("button", { name: "Delete" }).click();
    await dialog.getByRole("button", { name: "Delete" }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(calls).toStrictEqual([["remove"]]);
  });

  it("keeps the note when the user cancels", async () => {
    const calls: NoteEditorCall[] = [];
    const screen = await render(editorWith({ calls }));

    await screen.getByRole("button", { name: "Delete" }).click();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(calls).toStrictEqual([]);
  });

  it("closes the question when the parent opens another note", async () => {
    const calls: NoteEditorCall[] = [];
    const screen = await render(editorWith({ calls }));
    await screen.getByRole("button", { name: "Delete" }).click();
    await expect.element(dialog).toBeVisible();

    await screen.rerender(
      editorWith({ calls, note: { id: "n2", title: "Plans", body: "" } }),
    );

    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Plans");
    expect(calls).toStrictEqual([]);
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <NoteEditorActionsContext value={{ change: noop, remove: noop }}>
            <NoteEditor />
          </NoteEditorActionsContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useNoteEditor must be used inside a <NoteEditorContext> provider",
    );
  });

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(
        <UiProvider>
          <NoteEditorContext value={{ note: groceries, status: "saved" }}>
            <NoteEditor />
          </NoteEditorContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useNoteEditorActions must be used inside a <NoteEditorActionsContext> provider",
    );
  });
});
