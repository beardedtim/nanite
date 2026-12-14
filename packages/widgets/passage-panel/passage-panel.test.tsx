import { UiProvider } from "@nanite/components";
import type { Passage, PassageState } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { PassagePanel } from "./PassagePanel";
import {
  type PassagePanelContract,
  PassagePanelContext,
} from "./PassagePanelContext";

/** What the PassagePanel asked its parent to do, in order. */
type PanelCall = "retry" | "close";

const passage: Passage = {
  id: "p1",
  title: "On Unceasing Prayer",
  author: "John Cassian",
  work: "Conferences",
  era: "Nicene",
  traditions: ["Desert"],
  summary: "Prayer without ceasing.",
  text: "The mind should **cling** to this formula.\n\nA second paragraph.",
  source: "NPNF2 vol. 11, tr. Edgar C. S. Gibson",
};

/** The PassagePanel with its parent faked one level up; calls are recorded. */
async function renderPassagePanel(
  state: PassageState,
  headingLevel: 2 | 3 = 2,
) {
  const calls: PanelCall[] = [];
  const contract: PassagePanelContract = {
    passage: state,
    retry: () => {
      calls.push("retry");
    },
    close: () => {
      calls.push("close");
    },
  };
  const screen = await render(
    <UiProvider>
      <PassagePanelContext value={contract}>
        <PassagePanel headingLevel={headingLevel} />
      </PassagePanelContext>
    </UiProvider>,
  );
  return { calls, screen };
}

/** A heading level below the default, as in the Workspace. */
const subsectionLevel = 3;

describe("PassagePanel", () => {
  it("shows the open Passage in full, in a region named by its title", async () => {
    const { calls, screen } = await renderPassagePanel({
      state: "open",
      passage,
    });

    const region = screen.getByRole("region", { name: "On Unceasing Prayer" });
    await expect
      .element(
        region.getByRole("heading", { level: 2, name: "On Unceasing Prayer" }),
      )
      .toBeVisible();
    await expect
      .element(region.getByText("John Cassian · Conferences · Nicene · Desert"))
      .toBeVisible();
    await expect.element(region.getByRole("strong")).toHaveTextContent("cling");
    await expect.element(region.getByText("A second paragraph.")).toBeVisible();
    await expect
      .element(region.getByText("NPNF2 vol. 11, tr. Edgar C. S. Gibson"))
      .toBeVisible();

    await region.getByRole("button", { name: "Close passage" }).click();

    expect(calls).toStrictEqual(["close"]);
  });

  it("leaves an unknown era and no traditions out of the details", async () => {
    const { screen } = await renderPassagePanel({
      state: "open",
      passage: {
        ...passage,
        author: "Augustine",
        work: "Confessions",
        era: null,
        traditions: [],
      },
    });

    await expect
      .element(screen.getByText("Augustine · Confessions", { exact: true }))
      .toBeVisible();
  });

  it("lists several traditions as one part of the details", async () => {
    const { screen } = await renderPassagePanel({
      state: "open",
      passage: {
        ...passage,
        traditions: ["Protestant (Anglican)", "Catholic"],
      },
    });

    await expect
      .element(
        screen.getByText(
          "John Cassian · Conferences · Nicene · Protestant (Anglican), Catholic",
          { exact: true },
        ),
      )
      .toBeVisible();
  });

  it("takes focus when a Passage opens", async () => {
    const { screen } = await renderPassagePanel({ state: "loading", id: "p1" });

    await expect
      .element(screen.getByRole("region", { name: "Passage" }))
      .toHaveFocus();
  });

  it("puts the title at the heading level it is given", async () => {
    const { screen } = await renderPassagePanel(
      { state: "open", passage },
      subsectionLevel,
    );

    await expect
      .element(
        screen.getByRole("heading", {
          level: subsectionLevel,
          name: "On Unceasing Prayer",
        }),
      )
      .toBeVisible();
  });

  it("says it is opening the Passage, and can be closed", async () => {
    const { calls, screen } = await renderPassagePanel({
      state: "loading",
      id: "p1",
    });

    const region = screen.getByRole("region", { name: "Passage" });
    await expect
      .element(region.getByRole("status"))
      .toHaveTextContent("Opening passage…");
    await region.getByRole("button", { name: "Close passage" }).click();

    expect(calls).toStrictEqual(["close"]);
  });

  it("says when the Passage is no longer there, and can be closed", async () => {
    const { calls, screen } = await renderPassagePanel({
      state: "missing",
      id: "p1",
    });

    const region = screen.getByRole("region", { name: "Passage" });
    await expect
      .element(region.getByText("This passage is no longer available."))
      .toBeVisible();
    await region.getByRole("button", { name: "Close passage" }).click();

    expect(calls).toStrictEqual(["close"]);
  });

  it("shows why the Passage did not open, tries again, and can be closed", async () => {
    const { calls, screen } = await renderPassagePanel({
      state: "failed",
      id: "p1",
      message: "Could not open this passage.",
    });

    const region = screen.getByRole("region", { name: "Passage" });
    const alert = region.getByRole("alert");
    await expect
      .element(alert.getByText("Could not open this passage."))
      .toBeVisible();
    await alert.getByRole("button", { name: "Try again" }).click();
    await region.getByRole("button", { name: "Close passage" }).click();

    expect(calls).toStrictEqual(["retry", "close"]);
  });

  it("shows nothing while closed", async () => {
    const { screen } = await renderPassagePanel({ state: "closed" });

    await expect.element(screen.getByRole("region")).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Close passage" }))
      .not.toBeInTheDocument();
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <PassagePanel headingLevel={2} />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "usePassagePanel must be used inside a <PassagePanelContext> provider",
    );
  });
});
