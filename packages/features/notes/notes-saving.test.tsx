import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  autosave,
  fakeParent,
  groceries,
  notesWith,
  plansOpen,
  settle,
} from "./testNotes";

const groceriesSaved = ["save", "n1", { title: "Groceries", body: "" }];

describe("Notes saving", () => {
  it("saves the title once the user pauses typing", async () => {
    const parent = fakeParent({ autosaveDelayMs: autosave.atOnce });
    const screen = await render(notesWith(parent));

    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await expect.poll(() => parent.calls).toStrictEqual([groceriesSaved]);
    await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
    expect(parent.calls).toHaveLength(1);
  });

  it("saves edits to the note the user opened after another", async () => {
    const parent = fakeParent({ autosaveDelayMs: autosave.atOnce });
    const screen = await render(notesWith(parent));
    await screen.rerender(notesWith(parent, plansOpen));

    await screen.getByRole("textbox", { name: "Title" }).fill("Plans for May");

    await expect
      .poll(() => parent.calls)
      .toStrictEqual([["save", "n2", { title: "Plans for May", body: "" }]]);
  });

  it("saves rapid typing once, with the final text", async () => {
    // The feature's own delay: this is the test that it waits for a pause.
    const parent = fakeParent();
    const screen = await render(notesWith(parent));

    await screen.getByRole("textbox", { name: "Title" }).click();
    await userEvent.keyboard("Milk");

    await expect
      .poll(() => parent.calls, { timeout: 3000 })
      .toStrictEqual([["save", "n1", { title: "Milk", body: "" }]]);
  });

  it("shows Saving… while an edit waits for the user to pause", async () => {
    const parent = fakeParent({ autosaveDelayMs: autosave.never });
    const screen = await render(notesWith(parent));
    const status = screen.getByRole("status");
    await expect.element(status).toHaveTextContent("Saved");

    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await expect.element(status).toHaveTextContent("Saving…");
    expect(parent.calls).toStrictEqual([]);
  });

  it("does not save an edit that changes nothing", async () => {
    const parent = fakeParent({ autosaveDelayMs: autosave.never });
    const screen = await render(notesWith(parent));

    await screen.getByRole("textbox", { name: "Title" }).click();
    await userEvent.keyboard("A{Backspace}");
    await screen.unmount();

    expect(parent.calls).toStrictEqual([]);
  });

  it("shows Saving… until the parent confirms the save", async () => {
    const parent = fakeParent({
      save: ["hold"],
      autosaveDelayMs: autosave.atOnce,
    });
    const screen = await render(notesWith(parent));
    const status = screen.getByRole("status");

    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");
    await expect.poll(() => parent.held).toHaveLength(1);
    await expect.element(status).toHaveTextContent("Saving…");

    settle(parent, true);
    await expect.element(status).toHaveTextContent("Saved");
  });

  it("sends edits made during a save once it lands", async () => {
    const parent = fakeParent({
      save: ["hold"],
      autosaveDelayMs: autosave.atOnce,
    });
    const screen = await render(notesWith(parent));
    const title = screen.getByRole("textbox", { name: "Title" });

    await title.fill("Groceries");
    await expect.poll(() => parent.held).toHaveLength(1);
    await title.fill("Groceries and more");
    await expect.element(title).toHaveValue("Groceries and more");
    expect(parent.calls).toStrictEqual([groceriesSaved]);
    settle(parent, true);

    await expect
      .poll(() => parent.calls)
      .toStrictEqual([
        groceriesSaved,
        ["save", "n1", { title: "Groceries and more", body: "" }],
      ]);
    expect(parent.overlaps).toStrictEqual([]);
  });

  it("shows Not saved when a save fails, and retries on leaving", async () => {
    const parent = fakeParent({
      save: [false],
      autosaveDelayMs: autosave.atOnce,
    });
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Not saved");
    await screen.rerender(notesWith(parent, plansOpen));

    await expect
      .poll(() => parent.calls)
      .toStrictEqual([groceriesSaved, groceriesSaved]);
  });

  it("treats a broken promise to save as a failure", async () => {
    const parent = fakeParent({
      save: ["reject"],
      autosaveDelayMs: autosave.atOnce,
    });
    const screen = await render(notesWith(parent));

    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Not saved");
  });

  it("shows an unsaved draft again when the user comes back", async () => {
    const parent = fakeParent({
      save: [false, false],
      autosaveDelayMs: autosave.atOnce,
    });
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");
    await expect.poll(() => parent.calls).toHaveLength(1);

    await screen.rerender(notesWith(parent, plansOpen));
    await expect.poll(() => parent.calls).toHaveLength(2);
    // The stored copy is still blank; the draft wins.
    await screen.rerender(notesWith(parent));

    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Groceries");
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Not saved");
  });

  it("is not marked unsaved by another note's failure", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));
    const status = screen.getByRole("status");
    await expect.element(status).toHaveTextContent("Saved");

    await screen.rerender(
      notesWith(parent, { error: "Could not save the note." }),
    );

    await expect.element(screen.getByRole("alert")).toBeVisible();
    await expect.element(status).toHaveTextContent("Saved");
  });

  it("saves a waiting edit at once when the user opens another note", async () => {
    const parent = fakeParent({ autosaveDelayMs: autosave.never });
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");
    expect(parent.calls).toStrictEqual([]);

    await screen.rerender(notesWith(parent, plansOpen));

    expect(parent.calls).toStrictEqual([groceriesSaved]);
    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Plans");
  });

  it("saves a waiting edit at once when it goes away", async () => {
    const parent = fakeParent({ autosaveDelayMs: autosave.never });
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await screen.unmount();

    expect(parent.calls).toStrictEqual([groceriesSaved]);
  });

  it("saves a waiting edit at once when the page is closed", async () => {
    const parent = fakeParent({ autosaveDelayMs: autosave.never });
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    globalThis.dispatchEvent(new PageTransitionEvent("pagehide"));

    expect(parent.calls).toStrictEqual([groceriesSaved]);
  });

  it("keeps the user's typing when the stored note catches up", async () => {
    const parent = fakeParent({
      save: [true, "hold"],
      autosaveDelayMs: autosave.atOnce,
    });
    const screen = await render(notesWith(parent));
    const title = screen.getByRole("textbox", { name: "Title" });
    await title.fill("Groceries");
    await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
    await title.fill("Groceries and more");
    await expect.poll(() => parent.held).toHaveLength(1);

    // The first save reaches the stored copy while the next is in flight.
    await screen.rerender(
      notesWith(parent, { selectedNote: { ...groceries, title: "Groceries" } }),
    );

    await expect.element(title).toHaveValue("Groceries and more");
  });

  it("does not jump back to older text when reopened mid-save", async () => {
    const parent = fakeParent({
      save: ["hold"],
      autosaveDelayMs: autosave.never,
    });
    const screen = await render(notesWith(parent));
    const title = screen.getByRole("textbox", { name: "Title" });
    await title.fill("Groceries");
    await screen.rerender(notesWith(parent, plansOpen));
    expect(parent.held).toHaveLength(1);

    // Back before the save lands: the stored copy is still blank.
    await screen.rerender(notesWith(parent));

    // Checked at once, not retried, so a flash of the old text would fail.
    expect(title.element()).toHaveValue("Groceries");
    settle(parent, true);
    await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
    expect(title.element()).toHaveValue("Groceries");
  });

  it("shows changes stored elsewhere in an unedited note", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));

    await screen.rerender(
      notesWith(parent, { selectedNote: { ...groceries, title: "Elsewhere" } }),
    );

    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Elsewhere");
    expect(parent.calls).toStrictEqual([]);
  });

  it("keeps unsaved edits over changes stored elsewhere", async () => {
    const parent = fakeParent({
      save: [false],
      autosaveDelayMs: autosave.atOnce,
    });
    const screen = await render(notesWith(parent));
    const title = screen.getByRole("textbox", { name: "Title" });
    await title.fill("Mine");
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Not saved");

    await screen.rerender(
      notesWith(parent, { selectedNote: { ...groceries, title: "Elsewhere" } }),
    );

    await expect.element(title).toHaveValue("Mine");
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Not saved");
  });
});
