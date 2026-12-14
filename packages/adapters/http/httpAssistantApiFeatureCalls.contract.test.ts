import { describe, expect, it } from "vitest";
import { asking, assistantOnTheApi, replyTo } from "./test/assistantContract";

// Feature Calls through the API from the Assistant service's fake Model, their
// args as the JSON the service sends. `httpAssistantApi.contract.test.ts`
// checks that the adapter uses every route it owns.
const used = new Set<string>();

describe("httpAssistantApi on the API and the Assistant service: Feature Calls", () => {
  it("streams a Feature Call", async () => {
    const { assistant } = await assistantOnTheApi(used);

    const chunks = await replyTo(assistant, asking("search for grace"));

    expect(chunks).toContainEqual({
      type: "featureCall",
      name: "search:start",
      args: { query: "grace" },
    });
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });

  it("streams a Feature Call whose nested JSON args name a Collection the API sent", async () => {
    const { assistant } = await assistantOnTheApi(used);

    const chunks = await replyTo(
      assistant,
      asking("search for grace in bible"),
    );

    expect(chunks).toContainEqual({
      type: "featureCall",
      name: "search:start",
      args: {
        query: "grace",
        collections: [{ collectionId: "bible", filters: {} }],
      },
    });
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });
});
