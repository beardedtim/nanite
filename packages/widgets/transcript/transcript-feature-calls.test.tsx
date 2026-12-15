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

  it("shows what describeFeatureCall says a Feature Call did, as a card named by its title, each detail under its label", async () => {
    const described: FeatureCallPart[] = [];
    const { log } = await renderTranscript({
      messages: [fromAssistant("m1", [text("Searching."), searchGrace])],
      describeFeatureCall: (part) => {
        described.push(part);
        return {
          title: "Opened Search",
          details: [{ label: "Query", value: "“grace”" }],
          groups: [
            {
              heading: "Church Fathers",
              details: [
                { label: "Author", value: "Augustine" },
                { label: "Year", value: "350–430" },
              ],
            },
            { heading: "Desert Fathers", details: [] },
          ],
        };
      },
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    const card = reply.getByRole("group", { name: "Opened Search" });
    await expect.element(card).toBeVisible();
    const fathers = card.getByRole("group", { name: "Church Fathers" });
    await expect.element(fathers).toBeVisible();
    await expect
      .element(card.getByRole("group", { name: "Desert Fathers" }))
      .toBeVisible();
    expect(
      card
        .getByRole("term")
        .elements()
        .map((term) => term.textContent),
    ).toStrictEqual(["Query", "Author", "Year"]);
    expect(
      card
        .getByRole("definition")
        .elements()
        .map((value) => value.textContent),
    ).toStrictEqual(["“grace”", "Augustine", "350–430"]);
    expect(
      fathers
        .getByRole("definition")
        .elements()
        .map((value) => value.textContent),
    ).toStrictEqual(["Augustine", "350–430"]);
    await expect.element(reply.getByText(notAvailable)).not.toBeInTheDocument();
    expect(described).toContainEqual(searchGrace);
  });
});
