import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import {
  fakeSearchApi,
  portsFor,
  rejectingSearchApi,
  throwingSearchApi,
} from "./testSearch";
import { everyUseCase } from "./testUseCases";

// A Search API that throws or rejects is a bug, not the API failing: the
// safety net reports it as the use-case's failure event, and nothing escapes.
describe.each(everyUseCase)("$name", ({ start, started, failed }) => {
  it.each([
    ["throws", throwingSearchApi],
    ["rejects", rejectingSearchApi],
  ])(
    "ends in its failure event and returns undefined when the Search API %s",
    async (_how, api) => {
      const { events, result } = await drain(start(portsFor(api)));

      expect(events).toStrictEqual([started, failed]);
      expect(result).toBeUndefined();
    },
  );

  it("reports a failure instead of throwing when something goes wrong after its first event", async () => {
    const generator = start(portsFor(fakeSearchApi().api));
    await generator.next();

    expect(await generator.throw(new Error("boom"))).toStrictEqual({
      done: false,
      value: failed,
    });
    expect(await generator.next()).toStrictEqual({
      done: true,
      value: undefined,
    });
  });

  it("keeps its fallback when something goes wrong after the failure is reported", async () => {
    const generator = start(portsFor(fakeSearchApi().api));
    await generator.next();
    await generator.throw(new Error("boom"));

    expect(await generator.throw(new Error("again"))).toStrictEqual({
      done: true,
      value: undefined,
    });
  });
});
