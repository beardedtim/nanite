import type { AssistantApi, Message, ReplyChunk } from "@nanite/use-cases";

// Test support for the Assistant journeys, not a test file.

/**
 * Send and Stop are one button, and Stop ignores clicks for a moment after
 * Send turns into it (so a double-click on Send cannot Stop the Reply it
 * started). A User who means to Stop waits at least this long.
 */
export const pastStopGuardMs = 500;

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * An Assistant that says `before`, then waits until `release()` is called
 * before saying `after` and finishing. Each Reply waits on the same gate.
 */
export function gatedAssistant(before: string, after: string) {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  async function* reply(): AsyncGenerator<ReplyChunk> {
    yield { type: "partStarted", kind: "text" };
    yield { type: "textDelta", text: before };
    await gate;
    yield { type: "textDelta", text: after };
    yield { type: "partFinished" };
    yield { type: "finished" };
  }
  const assistant: AssistantApi = { reply: () => reply() };
  return { assistant, release: () => release() };
}

/** Records the Messages each Reply is asked for, then lets `inner` reply. */
export function recordingAssistant(inner: AssistantApi) {
  const received: (readonly Message[])[] = [];
  const assistant: AssistantApi = {
    reply: (messages, signal) => {
      received.push(messages);
      return inner.reply(messages, signal);
    },
  };
  return { assistant, received };
}
