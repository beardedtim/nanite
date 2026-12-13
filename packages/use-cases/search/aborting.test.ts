import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { fakeSearchApi } from "./testSearch";
import { everyUseCase } from "./testUseCases";

// Aborting a request supersedes it: the use-case ends with no further events,
// and never reports a failure, however the Search API answers the abort.
describe.each(everyUseCase)("$name aborted", ({ start, started }) => {
  it("yields nothing, and does not ask the Search API, when its signal has already aborted", async () => {
    const { api, searched, opened } = fakeSearchApi();
    const controller = new AbortController();
    controller.abort();

    const { events, result } = await drain(
      start({ search: api, signal: controller.signal }),
    );

    expect(events).toStrictEqual([]);
    expect(result).toBeUndefined();
    expect([...searched, ...opened]).toStrictEqual([]);
  });

  it.each([
    ["never answers", "never"],
    ["answers with an err", "errOnAbort"],
    ["rejects", "rejectOnAbort"],
  ] as const)(
    "ends with no further events when its signal aborts mid-request and the Search API %s",
    async (_how, answer) => {
      const { api } = fakeSearchApi({ answer });
      const controller = new AbortController();
      const generator = start({ search: api, signal: controller.signal });

      expect(await generator.next()).toStrictEqual({
        done: false,
        value: started,
      });
      const rest = drain(generator);
      controller.abort();

      expect(await rest).toStrictEqual({ events: [], result: undefined });
    },
  );

  it("does not ask the Search API when its signal aborts while the caller holds the first event", async () => {
    const { api, searched, opened } = fakeSearchApi();
    const controller = new AbortController();
    const generator = start({ search: api, signal: controller.signal });

    expect(await generator.next()).toStrictEqual({
      done: false,
      value: started,
    });
    controller.abort();

    expect(await drain(generator)).toStrictEqual({
      events: [],
      result: undefined,
    });
    expect([...searched, ...opened]).toStrictEqual([]);
  });

  it("ends with no further events when its signal aborts as the Search API answers", async () => {
    const controller = new AbortController();
    const { api } = fakeSearchApi();
    const answering = {
      search: (...args: Parameters<typeof api.search>) => {
        controller.abort();
        return api.search(...args);
      },
      passage: (...args: Parameters<typeof api.passage>) => {
        controller.abort();
        return api.passage(...args);
      },
    };
    const generator = start({ search: answering, signal: controller.signal });

    expect(await drain(generator)).toStrictEqual({
      events: [started],
      result: undefined,
    });
  });
});
