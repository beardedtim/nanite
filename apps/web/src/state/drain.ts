/** Folds every event of a use-case through `fold`, then resolves what it returns. */
export async function drain<Event, Returned>(
  events: AsyncGenerator<Event, Returned>,
  fold: (event: Event) => void,
): Promise<Returned> {
  const step = await events.next();
  if (step.done === true) {
    return step.value;
  }
  fold(step.value);
  return drain(events, fold);
}
