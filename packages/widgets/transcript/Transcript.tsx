import { Box, chakra, Stack, Text } from "@chakra-ui/react";
import { Markdown } from "@nanite/components";
import type {
  FeatureCallPart,
  Message,
  Part,
  ReplyPhase,
  Role,
  ThinkingPart,
} from "@nanite/use-cases";
import { memo, useCallback, useId, useState } from "react";
import { useTranscript } from "./TranscriptContext";

/** Each author's name, as the GLOSSARY has it. */
const authorName: Record<Role, string> = {
  user: "User",
  assistant: "Assistant",
};

/** What the Transcript says of a Feature Call nothing here handles. */
const notAvailable = "Not available here";

/** A Feature Call, as one muted line saying what it did. */
function FeatureCallLine({ part }: { readonly part: FeatureCallPart }) {
  // Read here, not passed down, so a new `describeFeatureCall` re-renders
  // only the Feature Call lines, not every memoised Message.
  const { describeFeatureCall } = useTranscript();
  return (
    <Text color="fg.muted" fontSize="sm">
      {describeFeatureCall(part) ?? notAvailable}
    </Text>
  );
}

/** The Thinking toggle's name, settled and while the Assistant is still at it. */
const thinkingName = "Thinking";
const thinkingLiveName = "Thinking…";

/**
 * Thinking Parts that sit next to each other, as one group the User can open
 * and close. It is open while the Assistant is still thinking in it, and
 * closed once it has moved on, unless the User has chosen otherwise.
 */
function ThinkingGroup({
  texts,
  live,
}: {
  readonly texts: readonly string[];
  readonly live: boolean;
}) {
  const contentId = useId();
  const [chosen, setChosen] = useState<boolean | undefined>(undefined);
  const open = chosen ?? live;
  const toggle = useCallback(() => setChosen(!open), [open]);
  const name = live ? thinkingLiveName : thinkingName;

  return (
    <Box>
      <chakra.button
        alignItems="center"
        aria-controls={contentId}
        aria-expanded={open}
        borderRadius="l1"
        color="fg.muted"
        cursor="pointer"
        display="inline-flex"
        fontSize="sm"
        gap="1.5"
        _focusVisible={{
          outline: "2px solid",
          outlineColor: "colorPalette.focusRing",
          outlineOffset: "2px",
        }}
        _hover={{ color: "fg", textDecoration: "underline" }}
        minHeight="11"
        onClick={toggle}
        type="button"
      >
        <chakra.span
          aria-hidden="true"
          display="inline-block"
          transform={open ? "rotate(90deg)" : undefined}
        >
          ▸
        </chakra.span>
        {name}
      </chakra.button>
      {/* Set apart like a quotation: it is the Assistant's aside, not its answer. */}
      <Box
        borderColor="border.emphasized"
        borderInlineStartWidth="2px"
        color="fg.muted"
        fontSize="sm"
        hidden={!open}
        id={contentId}
        paddingInlineStart="3"
      >
        <Stack gap="2">
          {texts.map((text, index) => (
            // Thinking is only ever appended, so an index is a stable key.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above.
            <Markdown key={index} source={text} streaming={false} />
          ))}
        </Stack>
      </Box>
    </Box>
  );
}

/**
 * One Part of a Message, other than Thinking, which `ThinkingGroup` shows.
 * The switch is exhaustive: a new Part kind fails to compile here until the
 * Transcript can show it.
 */
function PartView({
  part,
  streaming,
}: {
  readonly part: Exclude<Part, ThinkingPart>;
  readonly streaming: boolean;
}) {
  switch (part.kind) {
    case "text":
      return <Markdown source={part.text} streaming={streaming} />;
    case "featureCall":
      return <FeatureCallLine part={part} />;
    default:
      part satisfies never;
      return null;
  }
}

/**
 * What a Message shows, in order: each Part but Thinking on its own, and
 * Thinking Parts next to each other as one group. Each item keeps the index
 * of its first Part, which never changes as Parts are appended.
 */
type Shown =
  | {
      readonly kind: "part";
      readonly index: number;
      readonly part: Exclude<Part, ThinkingPart>;
    }
  | {
      readonly kind: "thinking";
      readonly index: number;
      readonly texts: readonly string[];
    };

function shownParts(parts: readonly Part[]): Shown[] {
  const shown: Shown[] = [];
  for (const [index, part] of parts.entries()) {
    const last = shown.at(-1);
    if (part.kind !== "thinking") {
      shown.push({ kind: "part", index, part });
    } else if (last?.kind === "thinking") {
      shown[shown.length - 1] = { ...last, texts: [...last.texts, part.text] };
    } else {
      shown.push({ kind: "thinking", index, texts: [part.text] });
    }
  }
  return shown;
}

/**
 * The index of the text Part that gets the cursor while streaming: the last
 * one, unless the Assistant is thinking after it, when nothing does.
 */
function cursorIndex(parts: readonly Part[]): number {
  if (parts.at(-1)?.kind === "thinking") {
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
  const thinking = message.parts.at(-1)?.kind === "thinking";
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
      {shown.map((item, position) =>
        // Parts are only ever appended, so each item's first index is a
        // stable key.
        item.kind === "thinking" ? (
          <ThinkingGroup
            key={item.index}
            live={streaming && position === shown.length - 1}
            texts={item.texts}
          />
        ) : (
          <PartView
            key={item.index}
            part={item.part}
            streaming={item.index === cursorAt}
          />
        ),
      )}
      {/* A Streaming Reply with no text yet still shows that text is coming,
          unless its Thinking already shows the Assistant at work. */}
      {streaming && cursorAt === -1 && !thinking ? (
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
