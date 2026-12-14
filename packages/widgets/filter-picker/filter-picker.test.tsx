import { UiProvider } from "@nanite/components";
import type {
  FacetOption,
  SearchFacets,
  SearchFilters,
} from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import type { Locator } from "vitest/browser";
import { render } from "vitest-browser-react";
import { FilterPicker } from "./FilterPicker";
import {
  type FilterPickerContract,
  FilterPickerContext,
} from "./FilterPickerContext";

const anyFilter: SearchFilters = {
  type: null,
  author: null,
  era: null,
  tradition: null,
};

/** A Facet option labelled with its value, uncounted unless `count` is given. */
function option(value: string, count: number | null = null): FacetOption {
  return { value, label: value, count };
}

const facets: SearchFacets = {
  types: [],
  authors: [option("Augustine of Hippo"), option("John Cassian")],
  eras: [option("Ante-Nicene"), option("Nicene")],
  traditions: [option("Latin"), option("Desert")],
};

/** The facets the search service gives: Types uncounted, the rest with labels and counts. */
const counted: SearchFacets = {
  types: [
    { value: "writings", label: "Writings", count: null },
    { value: "bible", label: "Bible", count: null },
  ],
  authors: [{ value: "augustine", label: "Augustine of Hippo", count: 12 }],
  eras: [],
  traditions: [],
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
    screen,
    filtered,
    type: screen.getByRole("combobox", { name: "Type" }),
    author: screen.getByRole("combobox", { name: "Author" }),
    era: screen.getByRole("combobox", { name: "Era" }),
    tradition: screen.getByRole("combobox", { name: "Tradition" }),
  };
}

async function optionsOf(select: Locator): Promise<string[]> {
  const options = await select.getByRole("option").all();
  return options.map((each) => each.element().textContent ?? "");
}

describe("FilterPicker", () => {
  it("offers any value, then each facet's values, for author, era and tradition", async () => {
    const { author, era, tradition } = await renderFilterPicker();

    await expect.element(author).toHaveDisplayValue("Any author");
    await expect.element(era).toHaveDisplayValue("Any era");
    await expect.element(tradition).toHaveDisplayValue("Any tradition");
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
    expect(await optionsOf(tradition)).toStrictEqual([
      "Any tradition",
      "Latin",
      "Desert",
    ]);
  });

  it("shows each option's label, then its count when it has one", async () => {
    const { type, author } = await renderFilterPicker(anyFilter, counted);

    await expect.element(type).toHaveDisplayValue("Any type");
    await expect
      .element(type.getByRole("option", { name: "Bible", exact: true }))
      .toBeInTheDocument();
    expect(await optionsOf(type)).toStrictEqual([
      "Any type",
      "Writings",
      "Bible",
    ]);
    await expect
      .element(author.getByRole("option", { name: "Augustine of Hippo · 12" }))
      .toBeInTheDocument();
  });

  it("lists the selects in the order Type, Author, Era, Tradition", async () => {
    const { screen } = await renderFilterPicker(anyFilter, {
      ...facets,
      types: counted.types,
    });

    const names = ["Type", "Author", "Era", "Tradition"];

    await expect
      .element(screen.getByRole("combobox", { name: "Tradition" }))
      .toBeVisible();
    expect(await screen.getByRole("combobox").all()).toHaveLength(names.length);
    names.forEach((name, index) => {
      expect(screen.getByRole("combobox").nth(index).element()).toBe(
        screen.getByRole("combobox", { name }).element(),
      );
    });
  });

  it("leaves out a Filter with no values to offer", async () => {
    const { screen } = await renderFilterPicker(anyFilter, counted);

    await expect
      .element(screen.getByRole("combobox", { name: "Author" }))
      .toBeInTheDocument();
    await expect
      .element(screen.getByRole("combobox", { name: "Tradition" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("combobox", { name: "Era" }))
      .not.toBeInTheDocument();
  });

  it("offers a Filter once it has values", async () => {
    const { tradition } = await renderFilterPicker(anyFilter, {
      ...counted,
      traditions: [{ value: "protestant", label: "Protestant", count: 3 }],
    });

    await expect.element(tradition).toBeInTheDocument();
    expect(await optionsOf(tradition)).toStrictEqual([
      "Any tradition",
      "Protestant · 3",
    ]);
  });

  it("shows the Filters chosen", async () => {
    const { author, era, tradition } = await renderFilterPicker({
      type: null,
      author: "John Cassian",
      era: "Nicene",
      tradition: null,
    });

    await expect.element(author).toHaveDisplayValue("John Cassian");
    await expect.element(era).toHaveDisplayValue("Nicene");
    await expect.element(tradition).toHaveDisplayValue("Any tradition");
  });

  it("keeps a chosen value listed when the facets no longer have it", async () => {
    const { author } = await renderFilterPicker(
      { ...anyFilter, author: "Origen" },
      { ...facets, authors: [option("John Cassian")] },
    );

    await expect.element(author).toHaveDisplayValue("Origen");
    expect(await optionsOf(author)).toStrictEqual([
      "Any author",
      "John Cassian",
      "Origen",
    ]);
  });

  it("keeps a Filter with a value chosen, when it has no values to offer", async () => {
    const { tradition } = await renderFilterPicker(
      { ...anyFilter, tradition: "anglican" },
      counted,
    );

    await expect.element(tradition).toHaveDisplayValue("anglican");
  });

  it("filters by the option's value, not its label", async () => {
    const { filtered, author } = await renderFilterPicker(anyFilter, counted);

    await author.selectOptions("Augustine of Hippo · 12");

    expect(filtered).toStrictEqual([
      { type: null, author: "augustine", era: null, tradition: null },
    ]);
  });

  it("filters at once when a value is picked, keeping the other Filters", async () => {
    const { filtered, author, era } = await renderFilterPicker({
      ...anyFilter,
      tradition: "Latin",
    });

    await author.selectOptions("Augustine of Hippo");
    expect(filtered).toStrictEqual([
      {
        type: null,
        author: "Augustine of Hippo",
        era: null,
        tradition: "Latin",
      },
    ]);

    await era.selectOptions("Ante-Nicene");
    expect(filtered.at(-1)).toStrictEqual({
      type: null,
      author: null,
      era: "Ante-Nicene",
      tradition: "Latin",
    });
  });

  it("filters by Type", async () => {
    const { filtered, type } = await renderFilterPicker(anyFilter, counted);

    await type.selectOptions("Bible");

    expect(filtered).toStrictEqual([{ ...anyFilter, type: "bible" }]);
  });

  it("clears a Filter when its any value is picked", async () => {
    const { filtered, tradition } = await renderFilterPicker({
      ...anyFilter,
      tradition: "Desert",
    });

    await tradition.selectOptions("Any tradition");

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
