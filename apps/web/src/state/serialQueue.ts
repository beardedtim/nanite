/** Runs a task once every task queued before it has settled. */
export type SerialQueue = <Returned>(
  task: () => Promise<Returned>,
) => Promise<Returned>;

/**
 * Tasks run one at a time, in the order they were queued. A task that
 * rejects passes its rejection to its caller and does not hold up the rest.
 */
export function createSerialQueue(): SerialQueue {
  let tail: Promise<unknown> = Promise.resolve();
  return (task) => {
    const run = tail.then(task);
    tail = run.catch(() => undefined);
    return run;
  };
}
