import {
  Alert,
  Box,
  Button,
  Flex,
  Heading,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Markdown } from "@nanite/components";
import type { Passage, PassageState } from "@nanite/use-cases";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { usePassagePanel, usePassagePanelActions } from "./PassagePanelContext";

/** The open Passage in full. */
function PassageView({
  passage,
  collectionLabel,
  headingId,
  headingLevel,
}: {
  readonly passage: Passage;
  readonly collectionLabel: string | null;
  readonly headingId: string;
  readonly headingLevel: 2 | 3;
}) {
  return (
    <Stack gap="3">
      <Heading as={`h${headingLevel}`} id={headingId} size="lg">
        {passage.title}
      </Heading>
      <Text color="fg.muted" fontSize="sm">
        {[collectionLabel, ...passage.details.map((detail) => detail.value)]
          .filter((part) => part !== null && part !== "")
          .join(" · ")}
      </Text>
      <Markdown source={passage.text} />
      <Text as="cite" color="fg.muted" fontSize="sm">
        {passage.source}
      </Text>
    </Stack>
  );
}

/**
 * The Passage the panel shows, as one string, or `null` while closed. A
 * string, so a new but equal reference does not take focus again.
 */
function shownKey(passage: PassageState): string | null {
  switch (passage.state) {
    case "closed":
      return null;
    case "open":
      return JSON.stringify([
        passage.passage.ref.collectionId,
        passage.passage.ref.id,
      ]);
    default:
      return JSON.stringify([passage.ref.collectionId, passage.ref.id]);
  }
}

/** What the panel shows for a Passage that is not open. */
function notOpen(
  passage: Exclude<PassageState, { state: "open" | "closed" }>,
  retry: () => void,
): ReactNode {
  switch (passage.state) {
    case "loading":
      return (
        <Text color="fg.muted" role="status">
          Opening passage…
        </Text>
      );
    case "missing":
      return <Text>This passage is no longer available.</Text>;
    case "failed":
      return (
        <Alert.Root alignItems="center" role="alert" status="error">
          <Alert.Indicator />
          <Alert.Title flex="1">{passage.message}</Alert.Title>
          <Button onClick={retry} size="sm" variant="outline">
            Try again
          </Button>
        </Alert.Root>
      );
    default:
      passage satisfies never;
      return null;
  }
}

export interface PassagePanelProps {
  /** The level of the Passage's title, under the heading the panel sits in. */
  readonly headingLevel: 2 | 3;
}

/**
 * One Passage in full: one the User opened from a Search's results, or one
 * shown on its own, such as a citation. It shows its title, its Collection
 * when the parent gives one (a Search covering several), its details, its
 * text and where it comes from. A region named by its title; until it opens,
 * by "Passage". Close passage is always there, whether it opens, fails or is
 * gone.
 */
export function PassagePanel({ headingLevel }: PassagePanelProps) {
  const { passage, collectionLabel } = usePassagePanel();
  const { retry, close } = usePassagePanelActions();
  const headingId = useId();
  const regionRef = useRef<HTMLElement>(null);
  const id = shownKey(passage);

  // A Passage the User opens takes focus, so reading goes on in the panel,
  // and is scrolled to when its top is out of view.
  useEffect(() => {
    const region = regionRef.current;
    if (id === null || region === null) {
      return;
    }
    region.focus({ preventScroll: true });
    const { top } = region.getBoundingClientRect();
    if (top < 0 || top > window.innerHeight) {
      region.scrollIntoView({ block: "start" });
    }
  }, [id]);

  if (passage.state === "closed") {
    return null;
  }
  const open = passage.state === "open";
  return (
    <Box
      aria-label={open ? undefined : "Passage"}
      aria-labelledby={open ? headingId : undefined}
      as="section"
      bg="bg.panel"
      borderColor="border"
      borderRadius="l3"
      borderWidth="1.5px"
      _focusVisible={{
        outline: "2px solid",
        outlineColor: "colorPalette.focusRing",
        outlineOffset: "2px",
      }}
      padding={{ base: "4", md: "6" }}
      ref={regionRef}
      tabIndex={-1}
    >
      <Stack gap="4">
        <Flex justify="flex-end">
          <Button onClick={close} size="sm" variant="outline">
            Close passage
          </Button>
        </Flex>
        {open ? (
          <PassageView
            collectionLabel={collectionLabel}
            headingId={headingId}
            headingLevel={headingLevel}
            passage={passage.passage}
          />
        ) : (
          notOpen(passage, retry)
        )}
      </Stack>
    </Box>
  );
}
