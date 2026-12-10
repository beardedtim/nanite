import { Box, Stack, Text } from "@chakra-ui/react";
import { Markdown } from "@nanite/components";
import type { Message, Part, Role } from "@nanite/use-cases";
import { useId } from "react";
import { useTranscript } from "./TranscriptContext";

/** Each author's name, as the GLOSSARY has it. */
const authorName: Record<Role, string> = {
  user: "User",
  assistant: "Assistant",
};

/**
 * One Part of a Message. The switch is exhaustive: a new Part kind fails to
 * compile here until the Transcript can show it.
 */
function PartView({
  part,
  streaming,
}: {
  readonly part: Part;
  readonly streaming: boolean;
}) {
  switch (part.kind) {
    case "text":
      return <Markdown source={part.text} streaming={streaming} />;
    default:
      part.kind satisfies never;
      return null;
  }
}

/** The index of the last text Part, which gets the cursor while streaming. */
function lastTextIndex(parts: readonly Part[]): number {
  return parts.findLastIndex((part) => part.kind === "text");
}

function MessageView({ message }: { readonly message: Message }) {
  const labelId = useId();
  const outcome = message.role === "assistant" ? message.outcome : undefined;
  const inProgress = outcome?.state === "replying";
  const cursorAt = inProgress ? lastTextIndex(message.parts) : -1;
  const fromUser = message.role === "user";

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
      bg={fromUser ? "bg.muted" : undefined}
      borderRadius="l3"
      gap="1"
      maxWidth={fromUser ? "80%" : undefined}
      paddingBlock={fromUser ? "2" : "0"}
      paddingInline={fromUser ? "3" : "0"}
    >
      <Text color="fg.muted" fontSize="xs" fontWeight="semibold" id={labelId}>
        {authorName[message.role]}
      </Text>
      {message.parts.map((part, index) => (
        <PartView
          // Parts are only ever appended, so an index is a stable key.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above.
          key={index}
          part={part}
          streaming={index === cursorAt}
        />
      ))}
      {/* A Reply with no text yet still shows that something is coming. */}
      {inProgress && cursorAt === -1 ? <Markdown source="" streaming /> : null}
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
}

/** Whether a Message is done changing, for its key. */
function settled(message: Message): boolean {
  return message.role === "user" || message.outcome.state !== "replying";
}

/**
 * The Messages of a Conversation, oldest first, as a `log`: assistive tech
 * announces each Message as it is added, and each Reply once it settles.
 * "Assistant is replying…" is announced separately, outside the log.
 */
export function Transcript() {
  const { messages, replying } = useTranscript();

  return (
    <Stack gap="3">
      <Stack aria-label="Conversation" gap="5" role="log">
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
        {replying ? "Assistant is replying…" : ""}
      </Box>
    </Stack>
  );
}
