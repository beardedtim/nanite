import { useEffect, useLayoutEffect } from "react";
import { useStableActions } from "./useStableActions";

// Test support, not exported from the package.

interface CountActions {
  readonly read: () => number;
}

interface ReaderProps {
  readonly actions: CountActions;
  readonly count: number;
  readonly reads: string[];
}

/** Calls `read` from its own layout and passive effects whenever `count` changes. */
function Reader({ actions, count, reads }: ReaderProps) {
  useLayoutEffect(() => {
    reads.push(`layout ${count}: ${actions.read()}`);
  }, [actions, count, reads]);
  useEffect(() => {
    reads.push(`passive ${count}: ${actions.read()}`);
  }, [actions, count, reads]);
  return null;
}

export interface CounterProps {
  readonly count: number;
  /** Each read, as `<effect> <count rendered>: <count read>`. */
  readonly reads: string[];
}

/** Provides a stable `read` returning `count` to a child that reads it from effects. */
export function Counter({ count, reads }: CounterProps) {
  const actions = useStableActions({ read: () => count });
  return <Reader actions={actions} count={count} reads={reads} />;
}
