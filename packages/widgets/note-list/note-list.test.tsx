import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { NoteList } from "./NoteList";
import {
  type NoteListActions,
  NoteListActionsContext,
  type NoteListContract,
  NoteListContext,
} from "./NoteListContext";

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
    ...overrides,
  };
  const actions: NoteListActions = {
    select: (id) => {
      calls.push(["select", id]);
    },
    create: () => {
      calls.push(["create"]);
    },
  };
  return { contract, actions, calls };
}

async function renderNoteList({
  contract,
  actions,
}: {
  readonly contract: NoteListContract;
  readonly actions: NoteListActions;
}) {
  const screen = await render(
    <UiProvider>
      <NoteListContext value={contract}>
        <NoteListActionsContext value={actions}>
          <NoteList />
        </NoteListActionsContext>
      </NoteListContext>
    </UiProvider>,
  );
  return screen.getByRole("navigation", { name: "Notes" });
}

describe("NoteList", () => {
  it("shows every note by its title", async () => {
    const fake = fakeNoteList();
    const list = await renderNoteList(fake);

    await expect
      .element(list.getByRole("button", { name: "Groceries" }))
      .toBeVisible();
    await expect
      .element(list.getByRole("button", { name: "Untitled" }))
      .toBeVisible();
  });

  it("marks the selected note", async () => {
    const fake = fakeNoteList({ selectedId: "n2" });
    const list = await renderNoteList(fake);

    await expect
      .element(list.getByRole("button", { name: "Untitled" }))
      .toHaveAttribute("aria-current", "true");
    await expect
      .element(list.getByRole("button", { name: "Groceries" }))
      .not.toHaveAttribute("aria-current");
  });

  it("asks its parent to select a note the user clicks", async () => {
    const { calls, ...fake } = fakeNoteList();
    const list = await renderNoteList(fake);

    await list.getByRole("button", { name: "Groceries" }).click();

    expect(calls).toStrictEqual([["select", "n1"]]);
  });

  it("asks its parent to create a note", async () => {
    const { calls, ...fake } = fakeNoteList();
    const list = await renderNoteList(fake);

    await list.getByRole("button", { name: "New note" }).click();

    expect(calls).toStrictEqual([["create"]]);
  });

  it("says so when there are no notes yet", async () => {
    const fake = fakeNoteList({ notes: [] });
    const list = await renderNoteList(fake);

    await expect.element(list.getByText("No notes yet")).toBeVisible();
    await expect
      .element(list.getByRole("button", { name: "New note" }))
      .toBeVisible();
  });

  it("fails loudly without a provider", async () => {
    const { actions } = fakeNoteList();
    await expect(
      render(
        <UiProvider>
          <NoteListActionsContext value={actions}>
            <NoteList />
          </NoteListActionsContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useNoteList must be used inside a <NoteListContext> provider",
    );
  });

  it("fails loudly without an actions provider", async () => {
    const { contract } = fakeNoteList();
    await expect(
      render(
        <UiProvider>
          <NoteListContext value={contract}>
            <NoteList />
          </NoteListContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useNoteListActions must be used inside a <NoteListActionsContext> provider",
    );
  });
});
