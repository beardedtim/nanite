import { UiProvider } from "@nanite/components";
import { useMemo, useState } from "react";
import {
  type ComposerContract,
  ComposerContext,
  type ComposerState,
} from "./ComposerContext";
import { Composer } from "./Composer";

/** What the Composer asked its parent to do, in order. */
export type ComposerCall = readonly ["send", string] | readonly ["stop"];

/**
 * Test support, not exported from the package: a parent that starts a Reply
 * as soon as a Message is sent, as the real one does, so Send turns into Stop
 * under the pointer. It records every contract call into `calls`.
 */
export function FakeComposerParent({
  calls,
}: {
  readonly calls: ComposerCall[];
}) {
  const [state, setState] = useState<ComposerState>("ready");
  const contract = useMemo<ComposerContract>(
    () => ({
      state,
      send: (text) => {
        calls.push(["send", text]);
        setState("replying");
        return true;
      },
      stop: () => {
        calls.push(["stop"]);
        setState("ready");
      },
    }),
    [calls, state],
  );
  return (
    <UiProvider>
      <ComposerContext value={contract}>
        <Composer />
      </ComposerContext>
    </UiProvider>
  );
}
