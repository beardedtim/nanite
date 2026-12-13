import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { openPassage, passageFailedMessage } from "./openPassage";
import {
  aPassage,
  errors,
  fakeSearchApi,
  portsFor,
  searchId,
} from "./testSearch";

const input = { searchId, requestId: "r-3", passageId: "antony-44" };
const opening = {
  type: "passageOpening",
  searchId,
  requestId: "r-3",
  passageId: "antony-44",
} as const;

describe("openPassage", () => {
  it("reports the Passage opening, then open, and returns it", async () => {
    const passage = aPassage();
    const { api, opened } = fakeSearchApi({ passage });
    const { signal } = new AbortController();

    const { events, result } = await drain(
      openPassage(input, { search: api, signal }),
    );

    expect(events).toStrictEqual([
      opening,
      { type: "passageOpened", searchId, requestId: "r-3", passage },
    ]);
    expect(result).toStrictEqual(passage);
    expect(opened).toStrictEqual([{ id: "antony-44", signal }]);
  });

  it("reports passageMissing when no Passage has the ID", async () => {
    const { api } = fakeSearchApi({ passage: undefined });

    const { events, result } = await drain(openPassage(input, portsFor(api)));

    expect(events).toStrictEqual([
      opening,
      {
        type: "passageMissing",
        searchId,
        requestId: "r-3",
        passageId: "antony-44",
      },
    ]);
    expect(result).toBeUndefined();
  });

  it.each(errors)(
    "reports passageFailed, naming the Passage, when the API answers %s",
    async (_kind, error) => {
      const { api } = fakeSearchApi({ failing: error });

      const { events, result } = await drain(openPassage(input, portsFor(api)));

      expect(events).toStrictEqual([
        opening,
        {
          type: "passageFailed",
          searchId,
          requestId: "r-3",
          passageId: "antony-44",
          message: "Could not open this passage.",
        },
      ]);
      expect(result).toBeUndefined();
      expect(passageFailedMessage).toBe("Could not open this passage.");
    },
  );
});
