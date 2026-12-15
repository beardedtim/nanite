import { UiProvider } from "@nanite/components";
import type { PassageState, PassageSummary } from "@nanite/use-cases";
import { useMemo, useState } from "react";
import { Search, type SearchProps } from "./Search";
import { SearchActionsContext, SearchContext } from "./SearchContext";
import {
  inWritings,
  loaded,
  passage,
  fakeContract,
  recordingActions,
  type SearchCall,
  searchState,
} from "./testSearch";

// Test support, not exported from the package.

/** A Passage text taller than a phone's screen. */
const longText = Array.from(
  { length: 40 },
  (_, index) => `Paragraph ${index + 1}. ${passage.text}`,
).join("\n\n");

/** `count` Passages, "Passage 1" to "Passage <count>", enough to scroll. */
function manyPassages(count: number): PassageSummary[] {
  return Array.from({ length: count }, (_, index) => ({
    ...passage,
    ref: inWritings(`m${index + 1}`),
    title: `Passage ${index + 1}`,
  }));
}

/**
 * Search under a fake parent that opens and closes Passages as the real one
 * does, over `count` loaded results, each with a long text. It records every call into `calls`.
 */
export function FakeSearchParent({
  calls,
  placement,
  count = 30,
}: {
  readonly calls: SearchCall[];
  readonly placement: SearchProps["placement"];
  readonly count?: number;
}) {
  const passages = useMemo(() => manyPassages(count), [count]);
  const [shown, setShown] = useState<PassageState>({ state: "closed" });
  const contract = useMemo(
    () =>
      fakeContract(
        searchState({
          results: loaded({ passages, total: count }),
          passage: shown,
        }),
      ),
    [count, passages, shown],
  );
  const actions = useMemo(
    () =>
      recordingActions(calls, {
        open: (ref) => {
          const summary = passages.find((each) => each.ref.id === ref.id);
          if (summary !== undefined) {
            setShown({
              state: "open",
              passage: {
                ...summary,
                text: longText,
                source: passage.source,
              },
            });
          }
        },
        close: () => {
          setShown({ state: "closed" });
        },
      }),
    [calls, passages],
  );
  return (
    <UiProvider>
      <SearchContext value={contract}>
        <SearchActionsContext value={actions}>
          <Search headingLevel={2} placement={placement} />
        </SearchActionsContext>
      </SearchContext>
    </UiProvider>
  );
}
