import { type RefObject, useInsertionEffect, useRef, useState } from "react";

type AnyAction = (...args: unknown[]) => unknown;

function keysOf(actions: object): string {
  return Object.keys(actions)
    .toSorted((a, b) => a.localeCompare(b, "en"))
    .join(", ");
}

function forwarder<T>(latest: RefObject<T>, key: string): AnyAction {
  return (...args) => {
    const action = latest.current[key as keyof T] as AnyAction;
    return action(...args);
  };
}

/**
 * Gives a set of actions one identity for the calling component's lifetime.
 *
 * Returns the same object on every render. Each of its members calls the
 * member of the same name from the latest `actions`, with the same arguments,
 * and returns its result. The latest `actions` is recorded before any layout or
 * passive effect runs, so effects in any component see the latest functions.
 * Call the members from event handlers and effects, never during render.
 *
 * The set of keys is fixed by the first render; a later render with different
 * keys throws.
 */
export function useStableActions<
  T extends { readonly [K in keyof T]: (...args: never[]) => unknown },
>(actions: T): T {
  const latest = useRef(actions);
  const [keys] = useState(() => keysOf(actions));
  // Every member of T is a function, and each key gets a forwarder to it.
  const [stable] = useState(
    () =>
      Object.fromEntries(
        Object.keys(actions).map((key) => [key, forwarder(latest, key)]),
      ) as unknown as T,
  );

  const nextKeys = keysOf(actions);
  if (nextKeys !== keys) {
    throw new Error(
      `useStableActions: the actions changed from ${keys} to ${nextKeys}`,
    );
  }

  useInsertionEffect(() => {
    latest.current = actions;
  });

  return stable;
}
