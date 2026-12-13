import { UiProvider } from "@nanite/components";
import type { SearchFacets, SearchFilters } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import type { Locator } from "vitest/browser";
import { render } from "vitest-browser-react";
import { FilterPicker } from "./FilterPicker";
import {
  type FilterPickerContract,
  FilterPickerContext,
} from "./FilterPickerContext";

const anyFilter: SearchFilters = { author: null, era: null, sect: null };

const facets: SearchFacets = {
  authors: ["Augustine of Hippo", "John Cassian"],
  eras: ["Ante-Nicene", "Nicene"],
  sects: ["Latin", "Desert"],
};

/** The FilterPicker with its parent faked one level up; `filter` is recorded. */
async function renderFilterPicker(
  filters: SearchFilters = anyFilter,
  shownFacets: SearchFacets = facets,
) {
  const filtered: SearchFilters[] = [];
  const contract: FilterPickerContract = {
    filters,
    facets: shownFacets,
    filter: (next) => {
      filtered.push(next);
    },
  };
  const screen = await render(
    <UiProvider>
      <FilterPickerContext value={contract}>
        <FilterPicker />
      </FilterPickerContext>
    </UiProvider>,
  );
  return {
    filtered,
    author: screen.getByRole("combobox", { name: "Author" }),
    era: screen.getByRole("combobox", { name: "Era" }),
    sect: screen.getByRole("combobox", { name: "Sect" }),
  };
}

async function optionsOf(select: Locator): Promise<string[]> {
  const options = await select.getByRole("option").all();
  return options.map((option) => option.element().textContent ?? "");
}

describe("FilterPicker", () => {
  it("offers any value, then each facet's values, for author, era and sect", async () => {
    const { author, era, sect } = await renderFilterPicker();

    await expect.element(author).toHaveDisplayValue("Any author");
    await expect.element(era).toHaveDisplayValue("Any era");
    await expect.element(sect).toHaveDisplayValue("Any sect");
    expect(await optionsOf(author)).toStrictEqual([
      "Any author",
      "Augustine of Hippo",
      "John Cassian",
    ]);
    expect(await optionsOf(era)).toStrictEqual([
      "Any era",
      "Ante-Nicene",
      "Nicene",
    ]);
    expect(await optionsOf(sect)).toStrictEqual([
      "Any sect",
      "Latin",
      "Desert",
    ]);
  });

  it("shows the Filters chosen", async () => {
    const { author, era, sect } = await renderFilterPicker({
      author: "John Cassian",
      era: "Nicene",
      sect: null,
    });

    await expect.element(author).toHaveDisplayValue("John Cassian");
    await expect.element(era).toHaveDisplayValue("Nicene");
    await expect.element(sect).toHaveDisplayValue("Any sect");
  });

  it("keeps a chosen value listed when the facets no longer have it", async () => {
    const { author } = await renderFilterPicker(
      { ...anyFilter, author: "Origen" },
      { ...facets, authors: ["John Cassian"] },
    );

    await expect.element(author).toHaveDisplayValue("Origen");
    expect(await optionsOf(author)).toStrictEqual([
      "Any author",
      "John Cassian",
      "Origen",
    ]);
  });

  it("filters at once when a value is picked, keeping the other Filters", async () => {
    const { filtered, author, era } = await renderFilterPicker({
      ...anyFilter,
      sect: "Latin",
    });

    await author.selectOptions("Augustine of Hippo");
    expect(filtered).toStrictEqual([
      { author: "Augustine of Hippo", era: null, sect: "Latin" },
    ]);

    await era.selectOptions("Ante-Nicene");
    expect(filtered.at(-1)).toStrictEqual({
      author: null,
      era: "Ante-Nicene",
      sect: "Latin",
    });
  });

  it("clears a Filter when its any value is picked", async () => {
    const { filtered, sect } = await renderFilterPicker({
      ...anyFilter,
      sect: "Desert",
    });

    await sect.selectOptions("Any sect");

    expect(filtered).toStrictEqual([anyFilter]);
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <FilterPicker />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useFilterPicker must be used inside a <FilterPickerContext> provider",
    );
  });
});
