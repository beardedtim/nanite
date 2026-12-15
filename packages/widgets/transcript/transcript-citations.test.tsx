import type { LookupPassage } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { fromAssistant, text, transcriptWith } from "./testTranscript";
import type {
  TranscriptActions,
  TranscriptContract,
} from "./TranscriptContext";

const confessions: LookupPassage = {
  collectionId: "ccel",
  id: "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
  where: "Confessions › Book I › Chapter 1",
};

const citing = `Augustine says so: [the Confessions](passage:${confessions.id.toUpperCase()}).`;

/** A parent that resolves only `confessions`, recording what it is asked and opens. */
function citationsParent() {
  const asked: string[] = [];
  const opened: LookupPassage[] = [];
  const contract: Partial<TranscriptContract> = {
    resolveCitation: (id) => {
      asked.push(id);
      return id.toLowerCase() === confessions.id ? confessions : undefined;
    },
  };
  const actions: TranscriptActions = {
    openCitation: (passage) => {
      opened.push(passage);
    },
  };
  return { asked, opened, contract, actions };
}

async function renderTranscript(
  contract: Partial<TranscriptContract>,
  actions: Partial<TranscriptActions> = {},
) {
  const screen = await render(transcriptWith(contract, actions));
  const reply = screen
    .getByRole("log", { name: "Conversation" })
    .getByRole("article", { name: "Assistant" });
  return { screen, reply };
}

describe("Transcript: Citations", () => {
  it("makes a Citation the parent resolves a link that asks it to open the Passage", async () => {
    const { asked, opened, contract, actions } = citationsParent();
    const { reply } = await renderTranscript(
      { ...contract, messages: [fromAssistant("m1", [text(citing)])] },
      actions,
    );

    const link = reply.getByRole("link", { name: "the Confessions" });
    await expect
      .element(link)
      .toHaveAccessibleDescription(`Open ${confessions.where}`);
    expect(asked).toContain(confessions.id.toUpperCase());

    await link.click();

    expect(opened).toStrictEqual([confessions]);
  });

  it("shows a Citation the parent cannot resolve as its text alone", async () => {
    const { opened, contract, actions } = citationsParent();
    const { reply } = await renderTranscript(
      {
        ...contract,
        messages: [
          fromAssistant("m1", [
            text(
              "See [x](passage:4d61930e-18b5-5c19-9f8a-53f8d837810b) for more.",
            ),
          ]),
        ],
      },
      actions,
    );

    await expect.element(reply.getByText("See x for more.")).toBeVisible();
    await expect.element(reply.getByRole("link")).not.toBeInTheDocument();
    await expect.element(reply.getByRole("button")).not.toBeInTheDocument();
    expect(opened).toStrictEqual([]);
  });

  it("makes a Citation a link once a later Lookup lets the parent resolve it", async () => {
    const { contract, actions } = citationsParent();
    const messages = [fromAssistant("m1", [text(citing)])];
    const { screen, reply } = await renderTranscript(
      { messages, resolveCitation: () => undefined },
      actions,
    );
    await expect.element(reply.getByRole("link")).not.toBeInTheDocument();

    await screen.rerender(transcriptWith({ ...contract, messages }, actions));

    await expect
      .element(reply.getByRole("link", { name: "the Confessions" }))
      .toBeVisible();
  });

  it("does not render an earlier Reply's text again while a later Reply streams, when the parent keeps its functions", async () => {
    const { asked, contract, actions } = citationsParent();
    const earlier = fromAssistant("m1", [text(citing)]);
    const streaming = { state: "replying", phase: "streaming" } as const;
    const { screen } = await renderTranscript(
      { ...contract, messages: [earlier] },
      actions,
    );
    const askedAtFirst = asked.length;
    expect(askedAtFirst).toBeGreaterThan(0);

    const streamOn = (sofar: string) =>
      screen.rerender(
        transcriptWith(
          {
            ...contract,
            messages: [earlier, fromAssistant("m2", [text(sofar)], streaming)],
          },
          actions,
        ),
      );
    await streamOn("It");
    await streamOn("It is");
    await streamOn("It is so.");

    await expect
      .element(screen.getByText("It is so.", { exact: false }))
      .toBeVisible();
    expect(asked).toHaveLength(askedAtFirst);
  });
});
