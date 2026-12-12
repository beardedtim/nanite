import type { AssistantApi, Message, ReplyChunk } from "@nanite/use-cases";

// Test support for the Assistant journeys, not a test file.

/** A promise that settles when `open()` is called, and stays open after. */
function createGate() {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open() };
}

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
  const releasing = createGate();
  async function* reply(): AsyncGenerator<ReplyChunk> {
    yield { type: "partStarted", kind: "text" };
    yield { type: "textDelta", text: before };
    await releasing.opened;
    yield { type: "textDelta", text: after };
    yield { type: "partFinished" };
    yield { type: "finished" };
  }
  const assistant: AssistantApi = { reply: () => reply() };
  return { assistant, release: releasing.open };
}

/**
 * An Assistant that moves one step each time the test opens a gate, so each
 * phase of its Reply can be seen on its own. It holds back `started` until
 * `start()`, so the Reply stays Waiting. Once started it says nothing until
 * `say()`, then says `before`, and waits until `finish()` to say `after` and
 * finish. Each Reply waits on the same gates.
 */
export function startGatedAssistant(before: string, after: string) {
  const starting = createGate();
  const saying = createGate();
  const finishing = createGate();
  async function* reply(): AsyncGenerator<ReplyChunk> {
    await starting.opened;
    yield { type: "started" };
    await saying.opened;
    yield { type: "partStarted", kind: "text" };
    yield { type: "textDelta", text: before };
    await finishing.opened;
    yield { type: "textDelta", text: after };
    yield { type: "partFinished" };
    yield { type: "finished" };
  }
  const assistant: AssistantApi = { reply: () => reply() };
  return {
    assistant,
    start: starting.open,
    say: saying.open,
    finish: finishing.open,
  };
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
