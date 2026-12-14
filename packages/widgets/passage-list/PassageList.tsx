import { Alert, Button, chakra, List, Stack, Text } from "@chakra-ui/react";
import type { MoreState, PassageSummary } from "@nanite/use-cases";
import {
  type MouseEvent,
  memo,
  useCallback,
  useEffect,
  useId,
  useRef,
} from "react";
import { usePassageList } from "./PassageListContext";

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

/**
 * One Passage in the results: a button named by its title, which opens it.
 * The author, work, era and summary describe it.
 */
const PassageItem = memo(function PassageItemBody({
  passage,
  pressed,
  onOpen,
}: {
  readonly passage: PassageSummary;
  readonly pressed: boolean;
  readonly onOpen: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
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
        onClick={onOpen}
        padding="3"
        textAlign="start"
        type="button"
        value={passage.id}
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
          {[passage.author, passage.work, passage.era]
            .filter((part) => part !== null && part !== "")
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
  const { query, filtered, results, openId, returnTo, open, retry, loadMore } =
    usePassageList();
  const listRef = useRef<HTMLUListElement>(null);

  // Back from a Passage: focus its button, in the middle of the view. Only
  // when `returnTo` changes or the list appears, so later changes to the
  // results (Load more) leave focus alone.
  useEffect(() => {
    if (returnTo === null) {
      return;
    }
    const button = listRef.current?.querySelector<HTMLButtonElement>(
      `button[value="${CSS.escape(returnTo)}"]`,
    );
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "center" });
  }, [returnTo]);

  // One handler for every row: each button carries its Passage's ID.
  const handleOpen = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      open(event.currentTarget.value);
    },
    [open],
  );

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
      <List.Root gap="2" listStyleType="none" ref={listRef} role="list">
        {results.passages.map((passage) => (
          <PassageItem
            key={passage.id}
            onOpen={handleOpen}
            passage={passage}
            pressed={passage.id === openId}
          />
        ))}
      </List.Root>
      {results.next === null ? null : (
        <More loadMore={loadMore} more={results.more} />
      )}
    </Stack>
  );
}
