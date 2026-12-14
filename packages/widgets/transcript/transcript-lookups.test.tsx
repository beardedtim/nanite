import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import {
  fromAssistant,
  lookup,
  text,
  thought,
  transcriptWith,
} from "./testTranscript";
import type { TranscriptContract } from "./TranscriptContext";

const cursor = "▍";
const streaming = { state: "replying", phase: "streaming" } as const;

async function renderTranscript(contract: Partial<TranscriptContract>) {
  const screen = await render(transcriptWith(contract));
  const log = screen.getByRole("log", { name: "Conversation" });
  return { screen, reply: log.getByRole("article", { name: "Assistant" }) };
}

describe("Transcript: Lookups", () => {
  it("shows Thinking, Lookups and Thinking that alternate as groups of their own, in order, before the text", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant("m1", [
          thought("Look it up."),
          lookup("Searched “grace” in Writings: 214 matches"),
          lookup("Read Confessions › Book I › Chapter 1"),
          thought("Now sum up."),
          text("Grace is a gift."),
        ]),
      ],
    });

    const names = ["Thinking", "Looked in the library · 2 steps", "Thinking"];
    const toggles = reply.getByRole("button");
    expect(toggles.all()).toHaveLength(names.length);
    await Promise.all(
      names.map((name, position) =>
        expect.element(toggles.nth(position)).toHaveAccessibleName(name),
      ),
    );
    const answer = reply.getByText("Grace is a gift.");
    await expect.element(answer).toBeVisible();
    // The text comes after the last group.
    expect(
      toggles.last().element().compareDocumentPosition(answer.element()),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("names a group of one Lookup in the singular", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant("m1", [
          lookup("Looked at what the library holds"),
          text("It holds a great deal."),
        ]),
      ],
    });

    await expect
      .element(
        reply.getByRole("button", { name: "Looked in the library · 1 step" }),
      )
      .toBeVisible();
  });

  it("shows the Lookups closed once the Reply is done, and opens and closes them on the User's toggle", async () => {
    const labels = [
      "Searched “grace” in Writings: 214 matches",
      "Read Confessions › Book I › Chapter 1",
      "Looked up authors named “augustin”",
    ];
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant("m1", [
          ...labels.map((label) => lookup(label)),
          text("Grace is a gift."),
        ]),
      ],
    });
    const toggle = reply.getByRole("button", {
      name: "Looked in the library · 3 steps",
    });
    const read = reply.getByText("Read Confessions › Book I › Chapter 1");

    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    await expect.element(read).not.toBeVisible();

    await toggle.click();

    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    await expect.element(reply.getByRole("list")).toBeVisible();
    const items = reply.getByRole("listitem");
    expect(items.all()).toHaveLength(labels.length);
    await Promise.all(
      labels.map((label, position) =>
        expect.element(items.nth(position).getByText(label)).toBeVisible(),
      ),
    );
    await expect.element(read).toBeVisible();

    await toggle.click();

    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    await expect.element(read).not.toBeVisible();
  });

  it("shows the Lookups open while they are the last thing in a Streaming Reply, with no cursor", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant(
          "m1",
          [lookup("Searched “grace” in Writings: 214 matches")],
          streaming,
        ),
      ],
    });

    const toggle = reply.getByRole("button", {
      name: "Looking in the library…",
    });
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    await expect
      .element(reply.getByText("Searched “grace” in Writings: 214 matches"))
      .toBeVisible();
    await expect.element(reply.getByText(cursor)).not.toBeInTheDocument();
  });

  it("closes the Lookups once the Assistant moves on to text, which gets the cursor", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant(
          "m1",
          [lookup("Searched “grace” in Writings: 214 matches"), text("Grace")],
          streaming,
        ),
      ],
    });

    await expect
      .element(
        reply.getByRole("button", { name: "Looked in the library · 1 step" }),
      )
      .toHaveAttribute("aria-expanded", "false");
    await expect.element(reply.getByText(cursor)).toBeVisible();
  });

  it("can be closed by the User while the Assistant is still looking", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant(
          "m1",
          [lookup("Searched “grace” in Writings: 214 matches")],
          streaming,
        ),
      ],
    });
    const toggle = reply.getByRole("button", {
      name: "Looking in the library…",
    });

    await toggle.click();

    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    await expect
      .element(reply.getByText("Searched “grace” in Writings: 214 matches"))
      .not.toBeVisible();
  });

  it("marks a failed Lookup as failed, and only that one", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant("m1", [
          lookup("Searched “grace” in Writings: 214 matches"),
          lookup("Could not search the library", false),
          text("I could not reach the library."),
        ]),
      ],
    });

    await reply
      .getByRole("button", { name: "Looked in the library · 2 steps" })
      .click();

    const items = reply.getByRole("listitem");
    await expect
      .element(items.nth(1))
      .toMatchTextContent("Failed: Could not search the library");
    await expect.element(items.nth(0)).not.toMatchTextContent("Failed");
  });
});
