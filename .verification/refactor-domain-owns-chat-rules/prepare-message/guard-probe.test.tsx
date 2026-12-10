// Evidence-only probe for review 1 of prepare-message. NOT part of the app's
// test suite: run-guard-probe.sh copies it into apps/web/test for one run and
// removes it again. It checks the store's synchronous guard
// (`controllers.has(id)` in useConversationsState.send): two sends in the same
// tick, before any event is folded, must give [true, false].
import type { AssistantApi, ReplyChunk } from "@nanite/use-cases";
import { useState } from "react";
import { expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { useConversationsState } from "../src/state/useConversationsState";

const id = "c-probe";

function probeAdapters() {
  const calls: number[] = [];
  let count = 0;
  const assistant: AssistantApi = {
    reply: () => {
      calls.push(calls.length + 1);
      // A Reply that never ends, so it stays in progress for the probe.
      return (async function* (): AsyncGenerator<ReplyChunk> {
        yield { type: "partStarted", kind: "text" };
        await new Promise<never>(() => undefined);
      })();
    },
  };
  return {
    calls,
    adapters: {
      assistant,
      clock: { now: () => "2026-12-09T10:00:00.000Z" },
      ids: {
        next: () => {
          count += 1;
          return `m-${count}`;
        },
      },
    },
  };
}

function Probe({
  adapters,
}: {
  readonly adapters: ReturnType<typeof probeAdapters>["adapters"];
}) {
  const store = useConversationsState(adapters);
  const [results, setResults] = useState<boolean[] | null>(null);
  const users = store
    .conversation(id)
    .messages.filter((message) => message.role === "user").length;
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          // Same tick: no event of the first send can have been folded yet.
          setResults([store.send(id, "first"), store.send(id, "second")]);
        }}
      >
        Send twice
      </button>
      <output aria-label="results">{JSON.stringify(results)}</output>
      <output aria-label="users">{users}</output>
    </div>
  );
}

it("accepts only the first of two sends in the same tick", async () => {
  const { adapters, calls } = probeAdapters();
  const screen = await render(<Probe adapters={adapters} />);

  await screen.getByRole("button", { name: "Send twice" }).click();
  await expect
    .element(screen.getByRole("status", { name: "users" }))
    .not.toHaveTextContent("0");
  // Let any second send's stream start too, if one was accepted.
  await new Promise((resolve) => setTimeout(resolve, 200));

  const results = screen
    .getByRole("status", { name: "results" })
    .element().textContent;
  const users = screen.getByRole("status", { name: "users" }).element()
    .textContent;
  console.log(
    `PROBE results=${results} userMessages=${users} assistantReplyCalls=${calls.length}`,
  );
  expect(results).toBe("[true,false]");
  expect(users).toBe("1");
  expect(calls).toHaveLength(1);
});
