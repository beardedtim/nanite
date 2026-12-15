import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { SearchBox } from "./SearchBox";
import {
  type SearchBoxActions,
  SearchBoxActionsContext,
  SearchBoxContext,
  type SearchBoxContract,
} from "./SearchBoxContext";

/** The SearchBox with its parent faked one level up; `search` is recorded. */
function searchBoxWith(searched: string[], query = "") {
  const contract: SearchBoxContract = { query };
  const actions: SearchBoxActions = {
    search: (text) => {
      searched.push(text);
    },
  };
  return (
    <UiProvider>
      <SearchBoxContext value={contract}>
        <SearchBoxActionsContext value={actions}>
          <SearchBox />
        </SearchBoxActionsContext>
      </SearchBoxContext>
    </UiProvider>
  );
}

async function renderSearchBox(query = "") {
  const searched: string[] = [];
  const screen = await render(searchBoxWith(searched, query));
  const landmark = screen.getByRole("search");
  return {
    searched,
    screen,
    box: landmark.getByRole("textbox", { name: "Search passages" }),
    searchButton: landmark.getByRole("button", { name: "Search" }),
  };
}

describe("SearchBox", () => {
  it("searches for what the User typed, trimmed, on the Search button", async () => {
    const { searched, box, searchButton } = await renderSearchBox();

    await box.fill("  prayer  ");
    await searchButton.click();

    expect(searched).toStrictEqual(["prayer"]);
    await expect.element(box).toHaveValue("  prayer  ");
  });

  it("searches on Enter", async () => {
    const { searched, box } = await renderSearchBox();

    await box.click();
    await userEvent.keyboard("grace{Enter}");

    expect(searched).toStrictEqual(["grace"]);
  });

  it("ignores a blank search", async () => {
    const { searched, box, searchButton } = await renderSearchBox();

    await searchButton.click();
    await box.fill("   ");
    await searchButton.click();
    await box.click();
    await userEvent.keyboard("{Enter}");

    expect(searched).toStrictEqual([]);
  });

  it("starts from the query last searched for", async () => {
    const { box } = await renderSearchBox("god");

    await expect.element(box).toHaveValue("god");
  });

  it("takes up a new query from its parent, and keeps the draft otherwise", async () => {
    const searched: string[] = [];
    const screen = await render(searchBoxWith(searched, "grace"));
    const box = screen.getByRole("textbox", { name: "Search passages" });

    await box.fill("half-typed");
    await screen.rerender(searchBoxWith(searched, "grace"));
    await expect.element(box).toHaveValue("half-typed");

    await screen.rerender(searchBoxWith(searched, "prayer"));
    await expect.element(box).toHaveValue("prayer");
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <SearchBox />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useSearchBox must be used inside a <SearchBoxContext> provider",
    );
  });

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(
        <UiProvider>
          <SearchBoxContext value={{ query: "" }}>
            <SearchBox />
          </SearchBoxContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useSearchBoxActions must be used inside a <SearchBoxActionsContext> provider",
    );
  });
});
