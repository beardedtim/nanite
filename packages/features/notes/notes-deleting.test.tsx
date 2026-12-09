import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { RenderResult } from "vitest-browser-react";
import { render } from "vitest-browser-react";
import {
  type FakeParent,
  fakeParent,
  type NotesCall,
  notesWith,
  plansOpen,
  settle,
} from "./testNotes";

// Chakra portals the dialog into document.body, outside the render container.
const dialog = page.getByRole("alertdialog", { name: "Delete this note?" });

// Long enough for the debounce to settle; expect.poll retries until then.
const settled = { timeout: 3000 };

async function confirmDelete(screen: RenderResult) {
  await screen.getByRole("button", { name: "Delete" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
}

/** Opens `plans` and edits it, as the user moves on. */
async function moveOn(parent: FakeParent, screen: RenderResult) {
  await screen.rerender(notesWith(parent, plansOpen));
  await screen.getByRole("textbox", { name: "Title" }).fill("Plans 2");
}

const plansSaved = ["save", "n2", { title: "Plans 2", body: "" }];

function savesOf(calls: readonly NotesCall[], id: string) {
  return calls.filter((call) => call[0] === "save" && call[1] === id);
}

describe("Notes deleting", () => {
  it("asks its parent to remove the note once the user confirms", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));

    await confirmDelete(screen);

    await expect.element(dialog).not.toBeInTheDocument();
    expect(parent.calls).toStrictEqual([["remove", "n1"]]);
  });

  it("keeps the note when the user cancels", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));

    await screen.getByRole("button", { name: "Delete" }).click();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(parent.calls).toStrictEqual([]);
  });

  it("removes a note once, however often the user confirms", async () => {
    const parent = fakeParent({ remove: ["hold"] });
    const screen = await render(notesWith(parent));

    await confirmDelete(screen);
    await expect.element(dialog).not.toBeInTheDocument();
    await confirmDelete(screen);

    expect(parent.calls).toStrictEqual([["remove", "n1"]]);
  });

  it("does not save a waiting edit once the note is removed", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await confirmDelete(screen);
    // By the time this edit saves, the removed note's would have too.
    await moveOn(parent, screen);
    await expect.poll(() => parent.calls, settled).toContainEqual(plansSaved);

    // The edit may have been saved before the delete; never after it.
    const removed = parent.calls.findIndex((call) => call[0] === "remove");
    expect(removed).toBeGreaterThanOrEqual(0);
    expect(savesOf(parent.calls.slice(removed), "n1")).toStrictEqual([]);
  });

  it("does not save typing during a removal that succeeds", async () => {
    const parent = fakeParent({ remove: ["hold"] });
    const screen = await render(notesWith(parent));

    await confirmDelete(screen);
    await screen.getByRole("textbox", { name: "Title" }).fill("Too late");
    settle(parent, true);
    await moveOn(parent, screen);
    await expect.poll(() => parent.calls, settled).toContainEqual(plansSaved);

    expect(savesOf(parent.calls, "n1")).toStrictEqual([]);
  });

  it("saves the title typed during a removal that fails", async () => {
    const parent = fakeParent({ remove: ["hold"] });
    const screen = await render(notesWith(parent));
    const title = screen.getByRole("textbox", { name: "Title" });

    await confirmDelete(screen);
    await title.fill("Groceries");
    expect(savesOf(parent.calls, "n1")).toStrictEqual([]);
    settle(parent, false);

    await expect
      .poll(() => parent.calls, settled)
      .toContainEqual(["save", "n1", { title: "Groceries", body: "" }]);
    await expect.element(title).toHaveValue("Groceries");
    await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
  });

  it("saves the body typed during a removal that fails", async () => {
    const parent = fakeParent({ remove: ["hold"] });
    const screen = await render(notesWith(parent));

    await confirmDelete(screen);
    await screen.getByRole("textbox", { name: "Body" }).click();
    await userEvent.keyboard("Milk");
    await expect
      .element(screen.getByRole("textbox", { name: "Body" }))
      .toHaveTextContent("Milk");
    settle(parent, false);

    await expect
      .poll(() => parent.calls, settled)
      .toContainEqual(["save", "n1", { title: "", body: "Milk" }]);
  });

  it("saves the draft when a removal fails after the user moved on", async () => {
    const parent = fakeParent({ remove: ["hold"] });
    const screen = await render(notesWith(parent));

    await confirmDelete(screen);
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");
    await screen.rerender(notesWith(parent, plansOpen));
    expect(savesOf(parent.calls, "n1")).toStrictEqual([]);
    settle(parent, false);

    await expect
      .poll(() => parent.calls, settled)
      .toContainEqual(["save", "n1", { title: "Groceries", body: "" }]);
  });

  it("treats a broken promise to remove as a failure", async () => {
    const parent = fakeParent({ remove: ["reject"] });
    const screen = await render(notesWith(parent));

    await confirmDelete(screen);
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await expect
      .poll(() => parent.calls, settled)
      .toContainEqual(["save", "n1", { title: "Groceries", body: "" }]);
  });
});
