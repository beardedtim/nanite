import { UiProvider } from "@nanite/components";
import type { Collection } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { CollectionPicker } from "./CollectionPicker";
import {
  type CollectionPickerActions,
  CollectionPickerActionsContext,
  CollectionPickerContext,
  type CollectionPickerContract,
} from "./CollectionPickerContext";

/** What the CollectionPicker asked its parent to do, in order. */
type PickerCall = readonly ["add" | "remove", string];

function collection(id: string, label: string): Collection {
  return { id, label, description: `The ${label}.`, filters: [] };
}

const writings = collection("ccel", "Writings");
const bible = collection("bible", "Bible");
const sefaria = collection("sefaria", "Sefaria");

/** The CollectionPicker with its parent faked one level up; calls are recorded. */
async function renderPicker(
  chosen: readonly string[],
  collections: readonly Collection[] = [writings, bible, sefaria],
) {
  const calls: PickerCall[] = [];
  const contract: CollectionPickerContract = { collections, chosen };
  const actions: CollectionPickerActions = {
    add: (id) => {
      calls.push(["add", id]);
    },
    remove: (id) => {
      calls.push(["remove", id]);
    },
  };
  const screen = await render(
    <UiProvider>
      <CollectionPickerContext value={contract}>
        <CollectionPickerActionsContext value={actions}>
          <CollectionPicker />
        </CollectionPickerActionsContext>
      </CollectionPickerContext>
    </UiProvider>,
  );
  const group = screen.getByRole("group", { name: "Collections" });
  return { calls, screen, group };
}

describe("CollectionPicker", () => {
  it("lists every Collection in order, pressed while chosen", async () => {
    const { group } = await renderPicker(["ccel", "sefaria"]);

    const buttons = group.getByRole("button");
    await expect.element(buttons.nth(0)).toHaveAccessibleName("Writings");
    await expect.element(buttons.nth(1)).toHaveAccessibleName("Bible");
    await expect.element(buttons.nth(2)).toHaveAccessibleName("Sefaria");
    await expect
      .element(group.getByRole("button", { name: "Writings" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(group.getByRole("button", { name: "Bible" }))
      .toHaveAttribute("aria-pressed", "false");
    await expect
      .element(group.getByRole("button", { name: "Sefaria" }))
      .toHaveAttribute("aria-pressed", "true");
  });

  it("adds a Collection not chosen, and removes one chosen", async () => {
    const { calls, group } = await renderPicker(["ccel", "sefaria"]);

    await group.getByRole("button", { name: "Bible" }).click();
    await group.getByRole("button", { name: "Sefaria" }).click();

    expect(calls).toStrictEqual([
      ["add", "bible"],
      ["remove", "sefaria"],
    ]);
  });

  it("can't untick the last Collection chosen, and says why", async () => {
    const { calls, group } = await renderPicker(["bible"]);

    const last = group.getByRole("button", { name: "Bible" });
    await expect.element(last).toHaveAttribute("aria-disabled", "true");
    await expect
      .element(last)
      .toHaveAccessibleDescription("A search needs at least one collection.");
    // aria-disabled keeps it focusable, so a click still reaches it.
    await last.click({ force: true });
    await group.getByRole("button", { name: "Writings" }).click();

    expect(calls).toStrictEqual([["add", "ccel"]]);
  });

  it("is hidden when there is only one Collection", async () => {
    const { screen } = await renderPicker(["bible"], [bible]);

    await expect.element(screen.getByRole("group")).not.toBeInTheDocument();
    await expect.element(screen.getByRole("button")).not.toBeInTheDocument();
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <CollectionPicker />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useCollectionPicker must be used inside a <CollectionPickerContext> provider",
    );
  });

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(
        <UiProvider>
          <CollectionPickerContext
            value={{ collections: [writings, bible], chosen: ["ccel"] }}
          >
            <CollectionPicker />
          </CollectionPickerContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useCollectionPickerActions must be used inside a <CollectionPickerActionsContext> provider",
    );
  });
});
