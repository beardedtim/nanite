import type { FeatureCallPart } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { fromAssistant, text, transcriptWith } from "./testTranscript";
import type { TranscriptContract } from "./TranscriptContext";

const searchGrace: FeatureCallPart = {
  kind: "featureCall",
  name: "search:start",
  args: { query: "grace" },
};

const notAvailable = /Not available here/u;

async function renderTranscript(contract: Partial<TranscriptContract>) {
  const screen = await render(transcriptWith(contract));
  return { screen, log: screen.getByRole("log", { name: "Conversation" }) };
}

describe("Transcript: Feature Calls", () => {
  it("says a Feature Call nothing here handles is Not available here", async () => {
    const { log } = await renderTranscript({
      messages: [
        fromAssistant("m1", [text("Searching."), searchGrace, text("Done.")]),
      ],
      describeFeatureCall: () => null,
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect
      .element(reply.getByText("Not available here", { exact: true }))
      .toBeVisible();
    expect(reply.element().textContent).toBe(
      "AssistantSearching.Not available hereDone.",
    );
  });

  it("shows what describeFeatureCall says a Feature Call did, as one line", async () => {
    const described: FeatureCallPart[] = [];
    const { log } = await renderTranscript({
      messages: [fromAssistant("m1", [text("Searching."), searchGrace])],
      describeFeatureCall: (part) => {
        described.push(part);
        return "Opened Search for “grace”";
      },
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect
      .element(reply.getByText("Opened Search for “grace”", { exact: true }))
      .toBeVisible();
    expect(reply.element().textContent).toBe(
      "AssistantSearching.Opened Search for “grace”",
    );
    await expect.element(reply.getByText(notAvailable)).not.toBeInTheDocument();
    expect(described).toContainEqual(searchGrace);
  });
});
