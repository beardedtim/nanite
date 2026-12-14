import type { InMemorySearch } from "@nanite/adapters";
import { page, userEvent } from "vitest/browser";
import { renderApp } from "./renderApp";

// Test support for the Search journeys, not a test file.

/**
 * Vitest's browser viewport when a test sets none: 414 px wide, below `lg`.
 * A test that changes the viewport puts this back afterwards.
 */
const defaultViewport = { width: 414, height: 896 } as const;

/** The Filters button's accessible name, with or without a count. */
const filtersButton = /^Filters/u;

/** What Search says before the first search. */
export const idleText = "Search Church Fathers and Desert Fathers.";

/** How many Passages of the whole corpus each query matches, with no Filters. */
export const matches = { prayer: 5, grace: 2, god: 16 } as const;

/** How many of `god`'s Passages are Augustine's. */
export const augustineOnGod = 3;

/** Wide enough (`lg`) for an open Passage to sit beside the results. */
export const wideViewport = { width: 1280, height: 800 } as const;

/** A phone: an open Passage takes the results' place. */
export const phoneViewport = { width: 390, height: 844 } as const;

export async function setViewport(size: {
  readonly width: number;
  readonly height: number;
}): Promise<void> {
  await page.viewport(size.width, size.height);
}

export async function resetViewport(): Promise<void> {
  await setViewport(defaultViewport);
}

/** Opens the app on `/search`, with what the Search journeys use. */
export async function openSearch(
  options: Parameters<typeof renderApp>[0] = {},
) {
  const app = await renderApp({ path: "/search", ...options });
  const { screen } = app;
  const box = screen.getByRole("textbox", { name: "Search passages" });
  return {
    ...app,
    heading: screen.getByRole("heading", { level: 1, name: "Search" }),
    box,
    // The results' list, not the navigation's.
    results: screen.getByRole("main").getByRole("list", { name: "Passages" }),
    status: screen.getByRole("status"),
    /** Types `query` into the box and presses Search. */
    searchFor: async (query: string) => {
      await box.fill(query);
      await screen.getByRole("button", { name: "Search", exact: true }).click();
    },
    /** The Collection picker. */
    picker: screen.getByRole("group", { name: "Collections" }),
    /** Opens the Filters drawer and picks `choice` in `collection`'s Filter `name`. */
    chooseFilter: async (collection: string, name: string, choice: string) => {
      await screen.getByRole("button", { name: filtersButton }).click();
      await page
        .getByRole("dialog", { name: "Filters" })
        .getByRole("region", { name: collection })
        .getByRole("combobox", { name })
        .selectOptions(choice);
      await userEvent.keyboard("{Escape}");
    },
    /** A Passage in the results, by its title. */
    passage: (title: string) => screen.getByRole("button", { name: title }),
  };
}

/**
 * A Search that answers as `inner` does, and keeps the signal of every
 * search and every Passage it is asked for, to see which were aborted.
 */
export function signalKeepingSearch(inner: InMemorySearch) {
  const signals: AbortSignal[] = [];
  const passageSignals: AbortSignal[] = [];
  const search: InMemorySearch = {
    search: (request, signal) => {
      signals.push(signal);
      return inner.search(request, signal);
    },
    passage: (id, signal) => {
      passageSignals.push(signal);
      return inner.passage(id, signal);
    },
    get collections() {
      return inner.collections;
    },
    get requests() {
      return inner.requests;
    },
    fail: inner.fail,
    succeed: inner.succeed,
    hold: inner.hold,
    release: inner.release,
  };
  /** Whether each search's signal is aborted, in the order they were made. */
  const aborted = (): readonly boolean[] =>
    signals.map((signal) => signal.aborted);
  /** Whether each Passage's signal is aborted, in the order they were opened. */
  const passagesAborted = (): readonly boolean[] =>
    passageSignals.map((signal) => signal.aborted);
  return { search, aborted, passagesAborted };
}

/** What a Search of every in-memory Collection, unfiltered, asks for. */
export const everyInMemoryCollection = [
  { collectionId: "fathers", filters: {} },
  { collectionId: "desert", filters: {} },
] as const;
