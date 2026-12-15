import { useBreakpointValue } from "@chakra-ui/react";
import { PageHeading } from "@nanite/components";
import { Search, SearchActionsContext, SearchContext } from "@nanite/features";
import { useSearchContract } from "../../state/useSearchContract";

/** The Search the page always shows. */
const searchId = "page";

/**
 * Searching the writings of the Fathers. Turns the `page` Search into the
 * Search contract. A new query clears the Filters; a Filter change searches
 * the same query again. An open Passage sits beside the results where there
 * is room for both (`lg` and wider), and over them below that.
 */
export function SearchScreen() {
  const { state, actions } = useSearchContract(searchId);
  const placement =
    useBreakpointValue<"beside" | "over">(
      { base: "over", lg: "beside" },
      // A client-only app: the first render can read the real width.
      { ssr: false },
    ) ?? "over";

  return (
    <>
      <PageHeading>Search</PageHeading>
      <SearchContext value={state}>
        <SearchActionsContext value={actions}>
          <Search headingLevel={2} placement={placement} />
        </SearchActionsContext>
      </SearchContext>
    </>
  );
}
