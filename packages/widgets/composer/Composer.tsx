import { Button, Field, HStack, Stack, Textarea } from "@chakra-ui/react";
import {
  type ChangeEvent,
  type KeyboardEvent,
  memo,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type ComposerState, useComposer } from "./ComposerContext";
import { stopGuardMs } from "./stopGuard";

/** The keyCode Safari gives the Enter that ends an input method's composing. */
const composingKeyCode = 229;

/**
 * Where the User writes a Message. Enter sends it and Shift+Enter adds a new
 * line. While a Reply is in progress the User can keep typing the next
 * Message, but it is not sent until the Reply ends; Stop takes Send's place.
 * An Archived Conversation cannot be written to.
 */
export const Composer = memo(function ComposerBody() {
  const { state, send, stop } = useComposer();
  const [draft, setDraft] = useState("");
  const archived = state === "archived";
  const canSend = state === "ready" && draft.trim() !== "";

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      setDraft(event.currentTarget.value);
    },
    [],
  );
  // When the button last turned from Send into Stop. Mounting while a Reply
  // is already going is not a turn: nobody was clicking Send.
  const previousState = useRef<ComposerState>(state);
  const stopShownAt = useRef(Number.NEGATIVE_INFINITY);
  useLayoutEffect(() => {
    if (state === "replying" && previousState.current !== "replying") {
      stopShownAt.current = performance.now();
    }
    previousState.current = state;
  }, [state]);

  const handleSend = useCallback(() => {
    if (canSend && send(draft)) {
      setDraft("");
    }
  }, [canSend, draft, send]);
  const handleStop = useCallback(() => {
    // A double-click on Send lands its second click here, just after the
    // swap. Only that window is ignored, so hammering Stop still Stops.
    if (performance.now() - stopShownAt.current < stopGuardMs) {
      return;
    }
    stop();
  }, [stop]);
  // A held key repeats; only its first press may Stop.
  const handleStopKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.repeat) {
        event.preventDefault();
      }
    },
    [],
  );
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      // Enter while an input method is composing a character picks it.
      // Safari reports that Enter after composition ends, with keyCode 229.
      if (
        event.key !== "Enter" ||
        event.shiftKey ||
        event.nativeEvent.isComposing ||
        event.keyCode === composingKeyCode
      ) {
        return;
      }
      // Never a new line: Enter only sends, even when it can't right now.
      event.preventDefault();
      handleSend();
    },
    [handleSend],
  );

  return (
    <Stack gap="2">
      <Field.Root disabled={archived}>
        <Field.Label>Message</Field.Label>
        <Textarea
          autoresize
          maxHeight="12lh"
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          value={draft}
        />
        {archived ? (
          <Field.HelperText>
            This Conversation is archived, so nothing can be sent.
          </Field.HelperText>
        ) : null}
      </Field.Root>
      <HStack justifyContent="flex-end">
        {/* One button that changes, so focus stays on it when it does. */}
        {state === "replying" ? (
          <Button
            key="action"
            onClick={handleStop}
            onKeyDown={handleStopKeyDown}
            variant="outline"
          >
            Stop
          </Button>
        ) : (
          // Blank text only marks Send unavailable (`aria-disabled`): a
          // disabled button drops focus, as Send does when it clears the
          // text it has just sent.
          <Button
            aria-disabled={canSend ? undefined : "true"}
            disabled={archived}
            key="action"
            onClick={handleSend}
          >
            Send
          </Button>
        )}
      </HStack>
    </Stack>
  );
});
