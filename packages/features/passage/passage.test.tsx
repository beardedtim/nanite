import { UiProvider } from "@nanite/components";
import type {
  Passage as PassageData,
  PassageRef,
  PassageState,
} from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Passage } from "./Passage";
import {
  type PassageActions,
  PassageActionsContext,
  PassageContext,
  type PassageContract,
} from "./PassageContext";

const ref: PassageRef = {
  collectionId: "ccel",
  id: "0b6e4c2a-8f1d-4c3e-9a57-2d8f3e1b6c40",
};

const confessions: PassageData = {
  ref,
  title: "Confessions, Book I, Chapter 1",
  details: [
    { label: "By", value: "Augustine of Hippo" },
    { label: "Work", value: "Confessions" },
  ],
  summary: "Our heart is restless.",
  text: "Our heart is *restless*, until it rests in you.",
  source: "NPNF1 vol. 1, tr. J. G. Pilkington",
};

/** A heading level other than the default, to see the one given is used. */
const underSubheading = 3;

/** What Passage asked its parent to do, in order. */
type PassageCall = "retry" | "close";

/** Passage under a fake parent holding `passage`, recording its calls. */
async function renderPassage(passage: PassageState, headingLevel: 2 | 3 = 2) {
  const calls: PassageCall[] = [];
  const contract: PassageContract = { passage };
  const actions: PassageActions = {
    retry: () => {
      calls.push("retry");
    },
    close: () => {
      calls.push("close");
    },
  };
  const screen = await render(
    <UiProvider>
      <PassageContext value={contract}>
        <PassageActionsContext value={actions}>
          <Passage headingLevel={headingLevel} />
        </PassageActionsContext>
      </PassageContext>
    </UiProvider>,
  );
  return { calls, screen };
}

describe("Passage", () => {
  it("says the Passage is opening", async () => {
    const { screen } = await renderPassage({ state: "loading", ref });

    const region = screen.getByRole("region", { name: "Passage" });
    await expect
      .element(region.getByRole("status"))
      .toHaveTextContent("Opening passage…");
    await expect
      .element(region.getByRole("button", { name: "Close passage" }))
      .toBeVisible();
  });

  it("shows the open Passage in full, with no Search around it", async () => {
    const { screen } = await renderPassage(
      { state: "open", passage: confessions },
      underSubheading,
    );

    const region = screen.getByRole("region", { name: confessions.title });
    await expect
      .element(
        region.getByRole("heading", {
          level: underSubheading,
          name: confessions.title,
        }),
      )
      .toBeVisible();
    await expect
      .element(region.getByText("Augustine of Hippo · Confessions"))
      .toBeVisible();
    await expect
      .element(region.getByRole("emphasis"))
      .toHaveTextContent("restless");
    await expect.element(region.getByText(confessions.source)).toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: "Search passages" }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByRole("list")).not.toBeInTheDocument();
  });

  it("says a Passage that is gone is no longer available", async () => {
    const { screen } = await renderPassage({ state: "missing", ref });

    await expect
      .element(screen.getByText("This passage is no longer available."))
      .toBeVisible();
  });

  it("offers to try again when the Passage failed to open", async () => {
    const { calls, screen } = await renderPassage({
      state: "failed",
      ref,
      message: "Could not open this passage.",
    });

    const alert = screen.getByRole("alert");
    await expect
      .element(alert.getByText("Could not open this passage."))
      .toBeVisible();

    await alert.getByRole("button", { name: "Try again" }).click();

    expect(calls).toStrictEqual(["retry"]);
  });

  it("asks its parent to close the Passage", async () => {
    const { calls, screen } = await renderPassage({
      state: "open",
      passage: confessions,
    });

    await screen.getByRole("button", { name: "Close passage" }).click();

    expect(calls).toStrictEqual(["close"]);
  });

  it("shows nothing while closed", async () => {
    const { screen } = await renderPassage({ state: "closed" });

    await expect.element(screen.getByRole("region")).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Close passage" }))
      .not.toBeInTheDocument();
  });
});
