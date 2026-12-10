import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { fakeAssistant, pullUntil, saying, send } from "./testChat";

/**
 * A signal that records the abort listeners still attached to it, so a test
 * can see what `sendMessage` leaves behind on a caller's long-lived signal.
 */
function recordingSignal() {
  const controller = new AbortController();
  const attached = new Set<unknown>();
  const signal = {
    get aborted() {
      return controller.signal.aborted;
    },
    addEventListener: (
      type: string,
      listener: () => void,
      options?: AddEventListenerOptions,
    ) => {
      attached.add(listener);
      controller.signal.addEventListener(type, listener, options);
    },
    removeEventListener: (type: string, listener: () => void) => {
      attached.delete(listener);
      controller.signal.removeEventListener(type, listener);
    },
  } as unknown as AbortSignal;
  return { signal, attached };
}

describe("sendMessage cleanup", () => {
  it("stops listening for Stop once the Reply finishes", async () => {
    const { signal, attached } = recordingSignal();

    await drain(send(saying({ type: "finished" }).assistant, { signal }));

    expect(attached.size).toBe(0);
  });

  it("stops listening for Stop once a cut-off stream ends", async () => {
    const { signal, attached } = recordingSignal();

    await drain(
      send(saying({ type: "textDelta", text: "Cut" }).assistant, { signal }),
    );

    expect(attached.size).toBe(0);
  });

  it("stops listening for Stop once the Reply fails", async () => {
    const { signal, attached } = recordingSignal();
    const { assistant } = fakeAssistant(function* () {
      yield { type: "textDelta", text: "Partial" };
      throw new Error("no service");
    });

    await drain(send(assistant, { signal }));

    expect(attached.size).toBe(0);
  });

  it("stops listening for Stop when the caller closes the use-case", async () => {
    const { signal, attached } = recordingSignal();
    const { assistant, record } = saying(
      { type: "textDelta", text: "One" },
      { type: "textDelta", text: "Two" },
      { type: "finished" },
    );
    const generator = send(assistant, { signal });

    await pullUntil(generator, (e) => e.type === "textDelta");
    await generator.return({ state: "stopped" });

    expect(attached.size).toBe(0);
    expect(record.closed).toBe(1);
  });
});
