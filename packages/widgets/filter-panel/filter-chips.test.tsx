import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { FilterChips } from "./FilterChips";
import {
  bible,
  type FilterPanelSetup,
  withFilterPanel,
  withoutFilterPanelActions,
  writings,
} from "./testFilterPanel";

/** FilterChips with their parent faked one level up; calls are recorded. */
async function renderChips(setup: FilterPanelSetup) {
  const { calls, element } = withFilterPanel(<FilterChips />, setup);
  const screen = await render(element);
  return {
    calls,
    screen,
    chips: screen.getByRole("list", { name: "Filters in force" }),
  };
}

async function chipTexts(
  chips: Awaited<ReturnType<typeof renderChips>>["chips"],
): Promise<string[]> {
  const items = await chips.getByRole("listitem").all();
  return items.map((each) => each.element().textContent ?? "");
}

const severalFiltered: FilterPanelSetup = {
  collections: [writings, bible],
  filters: [
    {
      collectionId: "ccel",
      filters: {
        tradition: { kind: "choice", value: "protestant" },
        year: { kind: "range", from: 300, to: 400 },
        work: { kind: "text", value: "City of God" },
      },
    },
    {
      collectionId: "bible",
      filters: { translation: { kind: "choice", value: "kjv" } },
    },
  ],
};

describe("FilterChips", () => {
  it("shows a chip per Filter in force, naming its Collection when there are several", async () => {
    const { chips } = await renderChips(severalFiltered);

    await expect.element(chips).toBeVisible();
    expect(await chipTexts(chips)).toStrictEqual([
      "Writings · Tradition: Protestant",
      "Writings · Year: 300–400",
      "Writings · Work: “City of God”",
      "Bible · Translation: King James Version",
    ]);
  });

  it("leaves the Collection out when the Search covers one", async () => {
    const { chips } = await renderChips({
      collections: [writings],
      filters: [
        {
          collectionId: "ccel",
          filters: { author: { kind: "choice", value: "origen" } },
        },
      ],
    });

    await expect.element(chips).toBeVisible();
    expect(await chipTexts(chips)).toStrictEqual(["Author: origen"]);
  });

  it.each([
    { from: 300, to: null, shown: "Year: from 300" },
    { from: null, to: 400, shown: "Year: to 400" },
    { from: 380, to: 380, shown: "Year: 380" },
  ])(
    "shows a range from $from to $to as “$shown”",
    async ({ from, to, shown }) => {
      const { chips } = await renderChips({
        collections: [writings],
        filters: [
          {
            collectionId: "ccel",
            filters: { year: { kind: "range", from, to } },
          },
        ],
      });

      await expect.element(chips).toHaveTextContent(shown);
    },
  );

  it("removes one Filter, or clears them all", async () => {
    const { calls, screen } = await renderChips(severalFiltered);

    await screen
      .getByRole("button", { name: "Remove Writings · Year: 300–400" })
      .click();
    await screen.getByRole("button", { name: "Clear filters" }).click();

    expect(calls).toStrictEqual([
      ["setFilter", "ccel", "year", null],
      ["clear"],
    ]);
  });

  it("shows nothing while no Filter is set", async () => {
    const { screen } = await renderChips({});

    await expect.element(screen.getByRole("list")).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Clear filters" }))
      .not.toBeInTheDocument();
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <FilterChips />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useFilterPanel must be used inside a <FilterPanelContext> provider",
    );
  });

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(withoutFilterPanelActions(<FilterChips />)),
    ).rejects.toThrow(
      "useFilterPanelActions must be used inside a <FilterPanelActionsContext> provider",
    );
  });
});
