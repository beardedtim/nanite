import { UiProvider } from "@nanite/components";
import type { PassageRef, PassageSummary } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { PassageList } from "./PassageList";
import {
  type PassageListActions,
  PassageListActionsContext,
  PassageListContext,
  type PassageListContract,
} from "./PassageListContext";

// A Search across several Collections, where Passages are told apart by
// their Collection as well as their ID.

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
  overrides: { passages?: readonly PassageSummary[]; total?: number } = {},
): PassageListContract["results"] {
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

/** The PassageList with its parent faked one level up; `open` is recorded. */
async function renderPassageList(overrides: Partial<PassageListContract>) {
  const opened: PassageRef[] = [];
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
    open: (opening) => {
      opened.push(opening);
    },
    retry: () => undefined,
    loadMore: () => undefined,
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
  return { opened, screen };
}

describe("PassageList across Collections", () => {
  it("names each Passage's Collection when the Search covers several", async () => {
    const { opened, screen } = await renderPassageList({
      collectionLabels: { ccel: "Writings", bible: "Bible" },
      results: loaded({
        passages: [
          summary("p1", "On Unceasing Prayer"),
          {
            ref: ref("p1", "bible"),
            title: "Pray without ceasing",
            summary: "Paul to the Thessalonians.",
            details: [{ label: "Reference", value: "1 Thess 5:17" }],
          },
        ],
      }),
    });

    await expect
      .element(screen.getByRole("button", { name: "On Unceasing Prayer" }))
      .toHaveAccessibleDescription(
        "Writings · John Cassian · Conferences · Nicene What On Unceasing Prayer says.",
      );
    const verse = screen.getByRole("button", { name: "Pray without ceasing" });
    await expect
      .element(verse)
      .toHaveAccessibleDescription(
        "Bible · 1 Thess 5:17 Paul to the Thessalonians.",
      );

    await verse.click();

    expect(opened).toStrictEqual([ref("p1", "bible")]);
  });

  it("marks the open Passage as pressed, telling Collections apart", async () => {
    const { screen } = await renderPassageList({
      openRef: ref("p2"),
      results: loaded({
        passages: [
          ...passages,
          { ...summary("p2", "Another p2"), ref: ref("p2", "bible") },
        ],
        total: 3,
      }),
    });

    await expect
      .element(screen.getByRole("button", { name: "On Discretion" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(screen.getByRole("button", { name: "On Unceasing Prayer" }))
      .toHaveAttribute("aria-pressed", "false");
    await expect
      .element(screen.getByRole("button", { name: "Another p2" }))
      .toHaveAttribute("aria-pressed", "false");
  });
});
