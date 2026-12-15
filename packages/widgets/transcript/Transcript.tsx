import { Box, Stack, Text } from "@chakra-ui/react";
import { Markdown, type MarkdownLinks } from "@nanite/components";
import type {
  FeatureCallPart,
  LookupPart,
  Message,
  Part,
  ReplyPhase,
  Role,
  ThinkingPart,
} from "@nanite/use-cases";
import { memo, useCallback, useId } from "react";
import { FeatureCallCard } from "./FeatureCallCard";
import {
  type IndexedLookup,
  type IndexedThinking,
  LookupsGroup,
  ThinkingGroup,
} from "./partGroups";
import { useTranscript, useTranscriptActions } from "./TranscriptContext";

/** Each author's name, as the GLOSSARY has it. */
const authorName: Record<Role, string> = {
  user: "User",
  assistant: "Assistant",
};

/** What the Transcript says of a Feature Call nothing here handles. */
const notAvailable = "Not available here";

/** A Feature Call, as a card saying what it did, or a line saying nothing here handles it. */
function FeatureCallView({ part }: { readonly part: FeatureCallPart }) {
  // Read here, not passed down, so a new `describeFeatureCall` re-renders
  // only the Feature Calls, not every memoised Message.
  const { describeFeatureCall } = useTranscript();
  const summary = describeFeatureCall(part);
  return summary === null ? (
    <Text color="fg.muted" fontSize="sm">
      {notAvailable}
    </Text>
  ) : (
    <FeatureCallCard summary={summary} />
  );
}

/** A Citation's href: `passage:` and the cited Passage's ID. */
const citationPrefix = "passage:";

/**
 * A text Part, as Markdown whose Citations are links that open the Passage
 * they name, when a Lookup in the Conversation returned it. Any other
 * `passage:` link is plain text, so a made-up Citation looks like none.
 */
function TextView({
  text,
  streaming,
}: {
  readonly text: string;
  readonly streaming: boolean;
}) {
  // Read here, not passed down, as for Feature Call lines: a new
  // `resolveCitation` re-renders every text Part, but nothing else of the
  // memoised Messages. So the parent keeps it while the Conversation's
  // Lookups are the same, and streamed text alone re-renders no earlier Reply.
  const { resolveCitation } = useTranscript();
  const { openCitation } = useTranscriptActions();
  const links = useCallback<MarkdownLinks>(
    (href) => {
      const passage = href.startsWith(citationPrefix)
        ? resolveCitation(href.slice(citationPrefix.length))
        : undefined;
      return passage === undefined
        ? undefined
        : {
            label: `Open ${passage.where}`,
            activate: () => openCitation(passage),
          };
    },
    [resolveCitation, openCitation],
  );
  return <Markdown links={links} source={text} streaming={streaming} />;
}

/** The Parts each group shows rather than `PartView`. */
type GroupedPart = ThinkingPart | LookupPart;

/**
 * One Part of a Message, other than Thinking and Lookups, which their groups
 * show. The switch is exhaustive: a new Part kind fails to compile here
 * until the Transcript can show it.
 */
function PartView({
  part,
  streaming,
}: {
  readonly part: Exclude<Part, GroupedPart>;
  readonly streaming: boolean;
}) {
  switch (part.kind) {
    case "text":
      return <TextView streaming={streaming} text={part.text} />;
    case "featureCall":
      return <FeatureCallView part={part} />;
    default:
      part satisfies never;
      return null;
  }
}

/**
 * What a Message shows, in order: each Part but Thinking and Lookups on its
 * own; Thinking Parts next to each other as one group, and Lookups next to
 * each other as another. Thinking and Lookups that alternate stay groups of
 * their own. Each item keeps the index of its first Part, which never
 * changes as Parts are appended.
 */
type Shown =
  | {
      readonly kind: "part";
      readonly index: number;
      readonly part: Exclude<Part, GroupedPart>;
    }
  | {
      readonly kind: "thinking";
      readonly index: number;
      readonly texts: readonly IndexedThinking[];
    }
  | {
      readonly kind: "lookups";
      readonly index: number;
      readonly lookups: readonly IndexedLookup[];
    };

function shownParts(parts: readonly Part[]): Shown[] {
  const shown: Shown[] = [];
  for (const [index, part] of parts.entries()) {
    const last = shown.at(-1);
    switch (part.kind) {
      case "thinking":
        if (last?.kind === "thinking") {
          shown[shown.length - 1] = {
            ...last,
            texts: [...last.texts, { index, text: part.text }],
          };
        } else {
          shown.push({
            kind: "thinking",
            index,
            texts: [{ index, text: part.text }],
          });
        }
        break;
      case "lookup":
        if (last?.kind === "lookups") {
          shown[shown.length - 1] = {
            ...last,
            lookups: [...last.lookups, { index, lookup: part }],
          };
        } else {
          shown.push({
            kind: "lookups",
            index,
            lookups: [{ index, lookup: part }],
          });
        }
        break;
      case "text":
      case "featureCall":
        shown.push({ kind: "part", index, part });
        break;
      default:
        part satisfies never;
    }
  }
  return shown;
}

/** Whether the Assistant is at work in a group: Thinking, or Lookups. */
function grouped(part: Part | undefined): boolean {
  return part?.kind === "thinking" || part?.kind === "lookup";
}

/**
 * The index of the text Part that gets the cursor while streaming: the last
 * one, unless the Assistant is thinking or looking in the library after it,
 * when nothing does.
 */
function cursorIndex(parts: readonly Part[]): number {
  if (grouped(parts.at(-1))) {
    return -1;
  }
  return parts.findLastIndex((part) => part.kind === "text");
}

const MessageView = memo(function MessageViewBody({
  message,
}: {
  readonly message: Message;
}) {
  const labelId = useId();
  const outcome = message.role === "assistant" ? message.outcome : undefined;
  const inProgress = outcome?.state === "replying";
  // Only a Streaming Reply gets the cursor: a Waiting one has nothing coming
  // yet, and the status line says so instead.
  const streaming =
    outcome?.state === "replying" && outcome.phase === "streaming";
  const cursorAt = streaming ? cursorIndex(message.parts) : -1;
  const atWork = grouped(message.parts.at(-1));
  const fromUser = message.role === "user";
  const shown = shownParts(message.parts);

  return (
    // While a Reply is in progress, its deltas must not be read out one by
    // one: `aria-live="off"` takes it out of the log's live region, and
    // `aria-busy` says it is still changing. The Transcript remounts it once
    // it settles, so the log announces the whole Message once.
    <Stack
      alignSelf={fromUser ? "flex-end" : "stretch"}
      aria-busy={inProgress ? "true" : undefined}
      aria-labelledby={labelId}
      aria-live={inProgress ? "off" : undefined}
      as="article"
      // The User's Messages sit in a drawn box; the Assistant's run as text.
      bg={fromUser ? "bg.panel" : undefined}
      borderColor="border"
      borderRadius="l3"
      borderWidth={fromUser ? "1.5px" : "0"}
      gap="1"
      maxWidth={fromUser ? "80%" : undefined}
      paddingBlock={fromUser ? "3" : "0"}
      paddingInline={fromUser ? "4" : "0"}
    >
      <Text color="fg.muted" fontSize="xs" fontWeight="semibold" id={labelId}>
        {authorName[message.role]}
      </Text>
      {shown.map((item, position) => {
        // Parts are only ever appended, so each item's first index is a
        // stable key.
        const live = streaming && position === shown.length - 1;
        switch (item.kind) {
          case "thinking":
            return (
              <ThinkingGroup key={item.index} live={live} texts={item.texts} />
            );
          case "lookups":
            return (
              <LookupsGroup
                key={item.index}
                live={live}
                lookups={item.lookups}
              />
            );
          case "part":
            return (
              <PartView
                key={item.index}
                part={item.part}
                streaming={item.index === cursorAt}
              />
            );
          default:
            item satisfies never;
            return null;
        }
      })}
      {/* A Streaming Reply with no text yet still shows that text is coming,
          unless its Thinking or Lookups already show the Assistant at work. */}
      {streaming && cursorAt === -1 && !atWork ? (
        <Markdown source="" streaming />
      ) : null}
      {outcome?.state === "stopped" ? (
        <Text color="fg.muted" fontSize="sm">
          Stopped
        </Text>
      ) : null}
      {outcome?.state === "failed" ? (
        <Text color="fg.error" fontSize="sm" role="alert">
          {outcome.error}
        </Text>
      ) : null}
    </Stack>
  );
});

/** Whether a Message is done changing, for its key. */
function settled(message: Message): boolean {
  return message.role === "user" || message.outcome.state !== "replying";
}

/**
 * The phase of the Reply in progress, or `null` when there is none. The Reply
 * in progress is the last Message, when it is the Assistant's and still
 * replying.
 */
function replyInProgress(messages: readonly Message[]): ReplyPhase | null {
  const last = messages.at(-1);
  if (last?.role !== "assistant" || last.outcome.state !== "replying") {
    return null;
  }
  return last.outcome.phase;
}

/** What the status line says in each phase of a Reply in progress. */
const statusText: Record<ReplyPhase, string> = {
  waiting: "Dialing the Assistant…",
  streaming: "Assistant is replying…",
};

/**
 * The Messages of a Conversation, oldest first, as a `log`: assistive tech
 * announces each Message as it is added, and each Reply once it settles.
 * The status line, outside the log, announces a Reply in progress: first
 * "Dialing the Assistant…" while it waits, then "Assistant is replying…".
 */
export const Transcript = memo(function TranscriptBody() {
  const { messages } = useTranscript();
  const phase = replyInProgress(messages);

  return (
    <Stack gap="3">
      <Stack aria-label="Conversation" gap="7" role="log">
        {messages.map((message) => (
          <MessageView
            // A new key when a Reply settles remounts it, so the log reads
            // it as one new Message rather than staying silent.
            key={`${message.id}:${settled(message) ? "settled" : "replying"}`}
            message={message}
          />
        ))}
      </Stack>
      {/* Always rendered, so screen readers announce each change. */}
      <Box color="fg.muted" fontSize="sm" role="status">
        {phase === null ? "" : statusText[phase]}
      </Box>
    </Stack>
  );
});
