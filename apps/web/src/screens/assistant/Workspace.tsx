import { Box, Button, Flex, Heading } from "@chakra-ui/react";
import { Search, SearchContext } from "@nanite/features";
import { launchSearchId } from "../../state/useSearchesState";
import { useSearchContract } from "../../state/useSearchContract";

interface WorkspaceProps {
  /** The key of the Launch whose Search the Workspace shows. */
  readonly launch: string;
  readonly onClose: () => void;
}

/**
 * The Workspace beside the Chat: the Search the current Launch started, under
 * a heading, with a button to close it until the next Launch. An open Passage
 * always takes the results' place here, since the Workspace is never wide.
 * It scrolls on its own, so the Chat beside it stays put.
 */
export function Workspace({ launch, onClose }: WorkspaceProps) {
  const contract = useSearchContract(launchSearchId(launch));
  return (
    <Box
      aria-label="Workspace"
      as="section"
      height="full"
      overflowY="auto"
      paddingInlineEnd="1"
    >
      <Flex align="center" gap="4" justify="space-between" marginBottom="4">
        <Heading as="h2" size="xl">
          Search
        </Heading>
        <Button onClick={onClose} size="sm" variant="outline">
          Close Workspace
        </Button>
      </Flex>
      <SearchContext value={contract}>
        <Search headingLevel={3} placement="over" />
      </SearchContext>
    </Box>
  );
}
