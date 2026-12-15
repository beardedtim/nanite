import { Box, Button, Flex, Heading } from "@chakra-ui/react";
import { useStableActions } from "@nanite/components";
import {
  Passage,
  type PassageActions,
  PassageActionsContext,
  PassageContext,
  type PassageContract,
  Search,
  SearchActionsContext,
  SearchContext,
} from "@nanite/features";
import { useMemo } from "react";
import { useSearchesStore } from "../../state/searchesStoreContext";
import { useSearchContract } from "../../state/useSearchContract";
import {
  citationSearchId,
  launchSearchId,
  type WorkspaceShown,
} from "../../state/useWorkspaceState";

interface ShownProps {
  readonly onClose: () => void;
}

/**
 * The Search a Launch started, under a heading, with a button to close the
 * Workspace until the next Launch or Citation. An open Passage always takes
 * the results' place here, since the Workspace is never wide.
 */
function LaunchSearch({
  launch,
  onClose,
}: ShownProps & { readonly launch: string }) {
  const { state, actions } = useSearchContract(launchSearchId(launch));
  return (
    <>
      <Flex align="center" gap="4" justify="space-between" marginBottom="4">
        <Heading as="h2" size="xl">
          Search
        </Heading>
        <Button onClick={onClose} size="sm" variant="outline">
          Close Workspace
        </Button>
      </Flex>
      <SearchContext value={state}>
        <SearchActionsContext value={actions}>
          <Search headingLevel={3} placement="over" />
        </SearchActionsContext>
      </SearchContext>
    </>
  );
}

/**
 * A Passage a Citation named, on its own: nothing stays behind it, so closing
 * it closes the Workspace.
 */
function CitedPassage({ onClose }: ShownProps) {
  const store = useSearchesStore();
  const { passage } = store.search(citationSearchId);
  const { retryPassage } = store;
  const contract = useMemo<PassageContract>(() => ({ passage }), [passage]);
  const actions = useStableActions<PassageActions>({
    retry: () => retryPassage(citationSearchId),
    close: onClose,
  });
  return (
    <PassageContext value={contract}>
      <PassageActionsContext value={actions}>
        <Passage headingLevel={2} />
      </PassageActionsContext>
    </PassageContext>
  );
}

interface WorkspaceProps extends ShownProps {
  /** What the Workspace shows. */
  readonly shown: WorkspaceShown;
}

/**
 * The Workspace beside the Chat: the Search the current Launch started, or a
 * Passage a Citation named, on its own. It scrolls on its own, so the Chat
 * beside it stays put.
 */
export function Workspace({ shown, onClose }: WorkspaceProps) {
  return (
    <Box
      aria-label="Workspace"
      as="section"
      height="full"
      overflowY="auto"
      paddingInlineEnd="1"
    >
      {shown.kind === "search" ? (
        <LaunchSearch launch={shown.launch} onClose={onClose} />
      ) : (
        <CitedPassage onClose={onClose} />
      )}
    </Box>
  );
}
