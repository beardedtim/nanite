import { StrictMode } from "react";
import { describe, expect, it } from "vitest";
import { render, renderHook } from "vitest-browser-react";
import { Counter } from "./testStableActions";
import { useStableActions } from "./useStableActions";

/** An interface, with no index signature, as every `XxxActions` is. */
interface GreetActions {
  readonly greet: (name: string) => string;
}

/** Each call to `greet`: the greeting it was built with, then the name. */
type Calls = [string, string][];

function useGreeter(greeting: string, calls: Calls): GreetActions {
  const actions: GreetActions = {
    greet: (name) => {
      calls.push([greeting, name]);
      return `${greeting}, ${name}`;
    },
  };
  return useStableActions(actions);
}

/** Renders `useGreeter` with the greeting "Hello"; rerender it with another. */
async function renderGreeter(calls: Calls) {
  return await renderHook(
    (greeting?: string) => useGreeter(greeting ?? "", calls),
    { initialProps: "Hello" },
  );
}

type Actions = Readonly<Record<string, () => void>>;

const doNothing = () => undefined;

describe("useStableActions", () => {
  it("returns the same object on every render, though the functions are new", async () => {
    const calls: Calls = [];
    const hook = await renderGreeter(calls);
    const first = hook.result.current;
    await hook.rerender("Hello again");

    expect(hook.result.current).toBe(first);
  });

  it("calls the latest function, with the arguments, and returns its result", async () => {
    const calls: Calls = [];
    const hook = await renderGreeter(calls);
    const first = hook.result.current;
    await hook.rerender("Hello again");

    expect(first.greet("Ada")).toBe("Hello again, Ada");
    expect(calls).toEqual([["Hello again", "Ada"]]);
  });

  it("gives effects in a child the latest function", async () => {
    const reads: string[] = [];
    const screen = await render(<Counter count={1} reads={reads} />);
    await screen.rerender(<Counter count={2} reads={reads} />);

    expect(reads).toEqual([
      "layout 1: 1",
      "passive 1: 1",
      "layout 2: 2",
      "passive 2: 2",
    ]);
  });

  it("gives effects in a child the latest function under StrictMode", async () => {
    const reads: string[] = [];
    const screen = await render(
      <StrictMode>
        <Counter count={1} reads={reads} />
      </StrictMode>,
    );
    await screen.rerender(
      <StrictMode>
        <Counter count={2} reads={reads} />
      </StrictMode>,
    );

    expect(reads).toEqual([
      "layout 1: 1",
      "passive 1: 1",
      "layout 1: 1",
      "passive 1: 1",
      "layout 2: 2",
      "passive 2: 2",
    ]);
  });

  it("keeps the same object when the same actions come in another order", async () => {
    const hook = await renderHook<Actions, Actions>(
      (actions) => useStableActions(actions ?? {}),
      { initialProps: { stop: doNothing, send: doNothing } },
    );
    const first = hook.result.current;

    await expect(
      hook.rerender({ send: doNothing, stop: doNothing }),
    ).resolves.toBeUndefined();
    expect(hook.result.current).toBe(first);
  });

  it("throws when the set of actions changes, naming the keys before and after", async () => {
    const hook = await renderHook<Actions, Actions>(
      (actions) => useStableActions(actions ?? {}),
      { initialProps: { stop: doNothing, send: doNothing } },
    );

    await expect(
      hook.rerender({ send: doNothing, retry: doNothing, stop: doNothing }),
    ).rejects.toThrow(
      new Error(
        "useStableActions: the actions changed from send, stop to retry, send, stop",
      ),
    );
  });
});
