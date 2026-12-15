import { Alert, Button, chakra, List, Stack, Text } from "@chakra-ui/react";
import type { MoreState, PassageRef, PassageSummary } from "@nanite/use-cases";
import { memo, useCallback, useEffect, useId, useRef } from "react";
import { usePassageList, usePassageListActions } from "./PassageListContext";

/** A failure the User can retry: its message, and Try again. */
function Failure({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => void;
}) {
  return (
    <Alert.Root alignItems="center" role="alert" status="error">
      <Alert.Indicator />
      <Alert.Title flex="1">{message}</Alert.Title>
      <Button onClick={onRetry} size="sm" variant="outline">
        Try again
      </Button>
    </Alert.Root>
  );
}

/** A reference as one string, to find its button by. */
function refKey(ref: PassageRef): string {
  return JSON.stringify([ref.collectionId, ref.id]);
}

/** Whether a reference names this Passage. */
function isRef(ref: PassageRef | null, passage: PassageSummary): boolean {
  return (
    ref !== null &&
    ref.collectionId === passage.ref.collectionId &&
    ref.id === passage.ref.id
  );
}

/**
 * One Passage in the results: a button named by its title, which opens it.
 * Its Collection (when the Search covers several), its details and its
 * summary describe it.
 */
const PassageItem = memo(function PassageItemBody({
  passage,
  collectionLabel,
  pressed,
  onOpen,
}: {
  readonly passage: PassageSummary;
  readonly collectionLabel: string | undefined;
  readonly pressed: boolean;
  readonly onOpen: (ref: PassageRef) => void;
}) {
  const handleClick = useCallback(() => {
    onOpen(passage.ref);
  }, [onOpen, passage.ref]);
  const titleId = useId();
  const detailsId = useId();
  const summaryId = useId();
  return (
    <List.Item>
      <chakra.button
        _focusVisible={{
          outline: "2px solid",
          outlineColor: "colorPalette.focusRing",
          outlineOffset: "2px",
        }}
        _hover={{ bg: pressed ? "sage.solid" : "bg.muted" }}
        aria-describedby={`${detailsId} ${summaryId}`}
        aria-labelledby={titleId}
        aria-pressed={pressed}
        // The open Passage is filled in the accent, as the open note is.
        bg={pressed ? "sage.solid" : "transparent"}
        borderColor={pressed ? "sage.border" : "border.muted"}
        borderRadius="l3"
        borderWidth="1.5px"
        color={pressed ? "sage.contrast" : undefined}
        cursor="pointer"
        display="block"
        onClick={handleClick}
        padding="3"
        textAlign="start"
        type="button"
        value={refKey(passage.ref)}
        width="full"
      >
        <Text as="span" display="block" fontWeight="semibold" id={titleId}>
          {passage.title}
        </Text>
        <Text
          as="span"
          color="fg.muted"
          display="block"
          fontSize="sm"
          id={detailsId}
        >
          {[collectionLabel, ...passage.details.map((detail) => detail.value)]
            .filter((part) => part !== undefined && part !== "")
            .join(" · ")}
        </Text>
        <Text as="span" display="block" fontSize="sm" id={summaryId}>
          {passage.summary}
        </Text>
      </chakra.button>
    </List.Item>
  );
});

/** Load more, or why more could not load, below the results. */
function More({
  more,
  loadMore,
}: {
  readonly more: MoreState;
  readonly loadMore: () => void;
}) {
  const loading = more.state === "loading";
  return (
    <>
      {more.state === "failed" ? (
        <Failure message={more.message} onRetry={loadMore} />
      ) : null}
      <Button
        alignSelf="center"
        disabled={loading}
        onClick={loadMore}
        variant="outline"
      >
        {loading ? "Loading more…" : "Load more"}
      </Button>
    </>
  );
}

/**
 * The results of a Search: how many match, each Passage to open, and Load
 * more while there are more pages. Shows that a search is under way, that it
 * failed, or that nothing matched. Shows nothing before the first search.
 */
export function PassageList() {
  const { query, filtered, results, collectionLabels, openRef, returnTo } =
    usePassageList();
  const { open, retry, loadMore } = usePassageListActions();
  const listRef = useRef<HTMLUListElement>(null);
  // A string, so a new but equal reference does not move focus again.
  const returnKey = returnTo === null ? null : refKey(returnTo);

  // Back from a Passage: focus its button, in the middle of the view. Only
  // when `returnTo` changes or the list appears, so later changes to the
  // results (Load more) leave focus alone.
  useEffect(() => {
    if (returnKey === null) {
      return;
    }
    const button = listRef.current?.querySelector<HTMLButtonElement>(
      `button[value="${CSS.escape(returnKey)}"]`,
    );
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "center" });
  }, [returnKey]);

  switch (results.state) {
    case "idle":
      return null;
    case "loading":
      return (
        <Text color="fg.muted" role="status">
          Searching…
        </Text>
      );
    case "failed":
      return <Failure message={results.message} onRetry={retry} />;
    case "loaded":
      break;
    default:
      results satisfies never;
      return null;
  }

  if (results.passages.length === 0) {
    return (
      <Text color="fg.muted" role="status">
        {filtered
          ? `No passages match “${query}” with these filters.`
          : `No passages match “${query}”.`}
      </Text>
    );
  }

  return (
    <Stack gap="3">
      <Text color="fg.muted" fontSize="sm" role="status">
        Showing {results.passages.length} of {results.total} passages
      </Text>
      {/* Safari drops list semantics when list-style is none; say it twice. */}
      <List.Root
        aria-label="Passages"
        gap="2"
        listStyleType="none"
        ref={listRef}
        role="list"
      >
        {results.passages.map((passage) => (
          <PassageItem
            collectionLabel={collectionLabels?.[passage.ref.collectionId]}
            key={refKey(passage.ref)}
            onOpen={open}
            passage={passage}
            pressed={isRef(openRef, passage)}
          />
        ))}
      </List.Root>
      {results.next === null ? null : (
        <More loadMore={loadMore} more={results.more} />
      )}
    </Stack>
  );
}
