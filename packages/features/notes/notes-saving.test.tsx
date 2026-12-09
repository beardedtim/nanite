import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  fakeParent,
  groceries,
  notesWith,
  plansOpen,
  settle,
} from "./testNotes";

// Long enough for the debounce to settle; expect.poll retries until then.
const settled = { timeout: 3000 };

const groceriesSaved = ["save", "n1", { title: "Groceries", body: "" }];

describe("Notes saving", () => {
  it("saves the title once the user pauses typing", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));

    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await expect
      .poll(() => parent.calls, settled)
      .toStrictEqual([groceriesSaved]);
    await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
    expect(parent.calls).toHaveLength(1);
  });

  it("saves rapid typing once, with the final text", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));

    await screen.getByRole("textbox", { name: "Title" }).click();
    await userEvent.keyboard("Milk");

    await expect
      .poll(() => parent.calls, settled)
      .toStrictEqual([["save", "n1", { title: "Milk", body: "" }]]);
  });

  it("does not save an edit that changes nothing", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));

    await screen.getByRole("textbox", { name: "Title" }).click();
    await userEvent.keyboard("A{Backspace}");

    await expect
      .element(screen.getByRole("status"), settled)
      .toHaveTextContent("Saved");
    expect(parent.calls).toStrictEqual([]);
  });

  it("shows Saving… until the parent confirms the save", async () => {
    const parent = fakeParent({ save: ["hold"] });
    const screen = await render(notesWith(parent));
    const status = screen.getByRole("status");
    await expect.element(status).toHaveTextContent("Saved");

    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");
    await expect.element(status).toHaveTextContent("Saving…");
    await expect.poll(() => parent.held, settled).toHaveLength(1);
    await expect.element(status).toHaveTextContent("Saving…");

    settle(parent, true);
    await expect.element(status).toHaveTextContent("Saved");
  });

  it("sends edits made during a save once it lands", async () => {
    const parent = fakeParent({ save: ["hold"] });
    const screen = await render(notesWith(parent));
    const title = screen.getByRole("textbox", { name: "Title" });

    await title.fill("Groceries");
    await expect.poll(() => parent.held, settled).toHaveLength(1);
    await title.fill("Groceries and more");
    // Leaving sends the newer draft, but only once the first save lands.
    await screen.rerender(notesWith(parent, plansOpen));
    expect(parent.calls).toStrictEqual([groceriesSaved]);
    settle(parent, true);

    await expect
      .poll(() => parent.calls, settled)
      .toStrictEqual([
        groceriesSaved,
        ["save", "n1", { title: "Groceries and more", body: "" }],
      ]);
    expect(parent.overlaps).toStrictEqual([]);
  });

  it("shows Not saved when a save fails, and retries on leaving", async () => {
    const parent = fakeParent({ save: [false] });
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await expect
      .element(screen.getByRole("status"), settled)
      .toHaveTextContent("Not saved");
    await screen.rerender(notesWith(parent, plansOpen));

    await expect
      .poll(() => parent.calls)
      .toStrictEqual([groceriesSaved, groceriesSaved]);
  });

  it("treats a broken promise to save as a failure", async () => {
    const parent = fakeParent({ save: ["reject"] });
    const screen = await render(notesWith(parent));

    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await expect
      .element(screen.getByRole("status"), settled)
      .toHaveTextContent("Not saved");
  });

  it("shows an unsaved draft again when the user comes back", async () => {
    const parent = fakeParent({ save: [false, false] });
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");
    await expect.poll(() => parent.calls, settled).toHaveLength(1);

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
    const parent = fakeParent();
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await screen.rerender(notesWith(parent, plansOpen));

    expect(parent.calls).toStrictEqual([groceriesSaved]);
    await expect
      .element(screen.getByRole("textbox", { name: "Title" }))
      .toHaveValue("Plans");
  });

  it("saves a waiting edit at once when it goes away", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    await screen.unmount();

    expect(parent.calls).toStrictEqual([groceriesSaved]);
  });

  it("saves a waiting edit at once when the page is closed", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));
    await screen.getByRole("textbox", { name: "Title" }).fill("Groceries");

    globalThis.dispatchEvent(new PageTransitionEvent("pagehide"));

    expect(parent.calls).toStrictEqual([groceriesSaved]);
  });

  it("keeps the user's typing when the stored note catches up", async () => {
    const parent = fakeParent();
    const screen = await render(notesWith(parent));
    const title = screen.getByRole("textbox", { name: "Title" });
    await title.fill("Groceries");
    await expect.poll(() => parent.calls, settled).toHaveLength(1);
    await title.fill("Groceries and more");

    // The first save lands while the user is still typing.
    await screen.rerender(
      notesWith(parent, { selectedNote: { ...groceries, title: "Groceries" } }),
    );

    await expect.element(title).toHaveValue("Groceries and more");
  });

  it("does not jump back to older text when reopened mid-save", async () => {
    const parent = fakeParent({ save: ["hold"] });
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
    const parent = fakeParent({ save: [false] });
    const screen = await render(notesWith(parent));
    const title = screen.getByRole("textbox", { name: "Title" });
    await title.fill("Mine");
    await expect
      .element(screen.getByRole("status"), settled)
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
