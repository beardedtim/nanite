import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { NoteList } from "./NoteList";
import { type NoteListContract, NoteListContext } from "./NoteListContext";

/**
 * A widget's contract is its whole world, so a fake contract is the right
 * seam here. Record what the widget asks its parent to do.
 */
function fakeNoteList(overrides: Partial<NoteListContract> = {}) {
  const calls: (readonly ["select", string] | readonly ["create"])[] = [];
  const contract: NoteListContract = {
    notes: [
      { id: "n1", title: "Groceries" },
      { id: "n2", title: "Untitled" },
    ],
    selectedId: null,
    select: (id) => {
      calls.push(["select", id]);
    },
    create: () => {
      calls.push(["create"]);
    },
    ...overrides,
  };
  return { contract, calls };
}

async function renderNoteList(contract: NoteListContract) {
  const screen = await render(
    <UiProvider>
      <NoteListContext value={contract}>
        <NoteList />
      </NoteListContext>
    </UiProvider>,
  );
  return screen.getByRole("navigation", { name: "Notes" });
}

describe("NoteList", () => {
  it("shows every note by its title", async () => {
    const { contract } = fakeNoteList();
    const list = await renderNoteList(contract);

    await expect
      .element(list.getByRole("button", { name: "Groceries" }))
      .toBeVisible();
    await expect
      .element(list.getByRole("button", { name: "Untitled" }))
      .toBeVisible();
  });

  it("marks the selected note", async () => {
    const { contract } = fakeNoteList({ selectedId: "n2" });
    const list = await renderNoteList(contract);

    await expect
      .element(list.getByRole("button", { name: "Untitled" }))
      .toHaveAttribute("aria-current", "true");
    await expect
      .element(list.getByRole("button", { name: "Groceries" }))
      .not.toHaveAttribute("aria-current");
  });

  it("asks its parent to select a note the user clicks", async () => {
    const { contract, calls } = fakeNoteList();
    const list = await renderNoteList(contract);

    await list.getByRole("button", { name: "Groceries" }).click();

    expect(calls).toStrictEqual([["select", "n1"]]);
  });

  it("asks its parent to create a note", async () => {
    const { contract, calls } = fakeNoteList();
    const list = await renderNoteList(contract);

    await list.getByRole("button", { name: "New note" }).click();

    expect(calls).toStrictEqual([["create"]]);
  });

  it("says so when there are no notes yet", async () => {
    const { contract } = fakeNoteList({ notes: [] });
    const list = await renderNoteList(contract);

    await expect.element(list.getByText("No notes yet")).toBeVisible();
    await expect
      .element(list.getByRole("button", { name: "New note" }))
      .toBeVisible();
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <NoteList />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useNoteList must be used inside a <NoteListContext> provider",
    );
  });
});
