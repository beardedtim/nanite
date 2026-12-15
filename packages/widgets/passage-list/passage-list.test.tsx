import { UiProvider } from "@nanite/components";
import type {
  MoreState,
  PassageRef,
  PassageSummary,
  SearchResults,
} from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { PassageList } from "./PassageList";
import {
  type PassageListActions,
  PassageListActionsContext,
  PassageListContext,
  type PassageListContract,
} from "./PassageListContext";

/** What the PassageList asked its parent to do, in order. */
type ListCall =
  readonly ["open", PassageRef] | readonly ["retry"] | readonly ["loadMore"];

function ref(id: string, collectionId = "ccel"): PassageRef {
  return { collectionId, id };
}

function summary(id: string, title: string): PassageSummary {
  return {
    ref: ref(id),
    title,
    summary: `What ${title} says.`,
    details: [
      { label: "By", value: "John Cassian" },
      { label: "In", value: "Conferences" },
      { label: "Era", value: "Nicene" },
    ],
  };
}

const passages = [
  summary("p1", "On Unceasing Prayer"),
  summary("p2", "On Discretion"),
];

function loaded(
  overrides: Partial<Extract<SearchResults, { state: "loaded" }>> = {},
): SearchResults {
  return {
    state: "loaded",
    passages,
    total: 2,
    options: {},
    next: null,
    more: { state: "idle" },
    ...overrides,
  };
}

/** The PassageList with its parent faked one level up; calls are recorded. */
async function renderPassageList(overrides: Partial<PassageListContract>) {
  const calls: ListCall[] = [];
  const contract: PassageListContract = {
    query: "prayer",
    filtered: false,
    results: loaded(),
    collectionLabels: null,
    openRef: null,
    returnTo: null,
    ...overrides,
  };
  const actions: PassageListActions = {
    open: (id) => {
      calls.push(["open", id]);
    },
    retry: () => {
      calls.push(["retry"]);
    },
    loadMore: () => {
      calls.push(["loadMore"]);
    },
  };
  const screen = await render(
    <UiProvider>
      <PassageListContext value={contract}>
        <PassageListActionsContext value={actions}>
          <PassageList />
        </PassageListActionsContext>
      </PassageListContext>
    </UiProvider>,
  );
  return { calls, screen };
}

function withMore(more: MoreState): SearchResults {
  return loaded({ total: 12, next: "cursor-2", more });
}

/** A phone-sized viewport, where 30 Passages run far below the fold. */
const phone = { width: 390, height: 844 };

describe("PassageList", () => {
  it("shows nothing before the first search", async () => {
    const { screen } = await renderPassageList({ results: { state: "idle" } });

    await expect.element(screen.getByRole("status")).not.toBeInTheDocument();
    await expect.element(screen.getByRole("list")).not.toBeInTheDocument();
  });

  it("says it is searching while results load", async () => {
    const { screen } = await renderPassageList({
      results: { state: "loading", options: null },
    });

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Searching…");
  });

  it("shows each Passage as a button named by its title, with its details and summary", async () => {
    const { calls, screen } = await renderPassageList({});

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Showing 2 of 2 passages");
    const items = screen.getByRole("listitem");
    await expect.element(items.nth(1)).toBeVisible();
    const first = screen.getByRole("button", { name: "On Unceasing Prayer" });
    await expect
      .element(first)
      .toHaveAccessibleDescription(
        "John Cassian · Conferences · Nicene What On Unceasing Prayer says.",
      );
    await expect.element(first).toHaveAttribute("aria-pressed", "false");
    await expect
      .element(screen.getByRole("button", { name: "Load more" }))
      .not.toBeInTheDocument();

    await screen.getByRole("button", { name: "On Discretion" }).click();

    expect(calls).toStrictEqual([["open", ref("p2")]]);
  });

  it("shows only the details a Passage has", async () => {
    const { screen } = await renderPassageList({
      results: loaded({
        passages: [
          {
            ...summary("p3", "In the beginning"),
            details: [{ label: "Translation", value: "KJV" }],
          },
          { ...summary("p4", "Untitled"), details: [] },
        ],
        total: 2,
      }),
    });

    await expect
      .element(screen.getByRole("button", { name: "In the beginning" }))
      .toHaveAccessibleDescription("KJV What In the beginning says.");
    await expect
      .element(screen.getByRole("button", { name: "Untitled" }))
      .toHaveAccessibleDescription("What Untitled says.");
  });

  it("marks the open Passage as pressed", async () => {
    const { screen } = await renderPassageList({ openRef: ref("p2") });

    await expect
      .element(screen.getByRole("button", { name: "On Discretion" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(screen.getByRole("button", { name: "On Unceasing Prayer" }))
      .toHaveAttribute("aria-pressed", "false");
  });

  it("says when nothing matches the query", async () => {
    const { screen } = await renderPassageList({
      query: "zzzz",
      results: loaded({ passages: [], total: 0 }),
    });

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("No passages match “zzzz”.");
    await expect.element(screen.getByRole("list")).not.toBeInTheDocument();
  });

  it("says when nothing matches the query with the Filters set", async () => {
    const { screen } = await renderPassageList({
      query: "zzzz",
      filtered: true,
      results: loaded({ passages: [], total: 0 }),
    });

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("No passages match “zzzz” with these filters.");
  });

  it("shows why a search failed, and tries again", async () => {
    const { calls, screen } = await renderPassageList({
      results: {
        state: "failed",
        message: "Could not search right now.",
        options: null,
      },
    });

    const alert = screen.getByRole("alert");
    await expect
      .element(alert.getByText("Could not search right now."))
      .toBeVisible();
    await alert.getByRole("button", { name: "Try again" }).click();

    expect(calls).toStrictEqual([["retry"]]);
  });

  it("loads more while there is a next page", async () => {
    const { calls, screen } = await renderPassageList({
      results: withMore({ state: "idle" }),
    });

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Showing 2 of 12 passages");
    await screen.getByRole("button", { name: "Load more" }).click();

    expect(calls).toStrictEqual([["loadMore"]]);
  });

  it("can't load more again while more loads", async () => {
    const { screen } = await renderPassageList({
      results: withMore({ state: "loading" }),
    });

    await expect
      .element(screen.getByRole("button", { name: "Loading more…" }))
      .toBeDisabled();
  });

  it("shows why more could not load, and tries again", async () => {
    const { calls, screen } = await renderPassageList({
      results: withMore({
        state: "failed",
        message: "Could not load more passages.",
      }),
    });

    const alert = screen.getByRole("alert");
    await expect
      .element(alert.getByText("Could not load more passages."))
      .toBeVisible();
    await alert.getByRole("button", { name: "Try again" }).click();

    expect(calls).toStrictEqual([["loadMore"]]);
    await expect
      .element(screen.getByRole("button", { name: "On Discretion" }))
      .toBeVisible();
  });

  it("takes the User back to the Passage they closed: focused, and in view", async () => {
    await page.viewport(phone.width, phone.height);
    const many = Array.from({ length: 30 }, (_, index) =>
      summary(`p${index + 1}`, `Passage ${index + 1}`),
    );
    const { screen } = await renderPassageList({
      results: loaded({ passages: many, total: 30 }),
      returnTo: ref("p25"),
    });

    const back = screen.getByRole("button", { name: "Passage 25" });
    await expect.element(back).toHaveFocus();
    await expect.element(back).toBeInViewport();
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <PassageList />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "usePassageList must be used inside a <PassageListContext> provider",
    );
  });

  it("fails loudly without an actions provider", async () => {
    const contract: PassageListContract = {
      query: "prayer",
      filtered: false,
      results: loaded(),
      collectionLabels: null,
      openRef: null,
      returnTo: null,
    };
    await expect(
      render(
        <UiProvider>
          <PassageListContext value={contract}>
            <PassageList />
          </PassageListContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "usePassageListActions must be used inside a <PassageListActionsContext> provider",
    );
  });
});
