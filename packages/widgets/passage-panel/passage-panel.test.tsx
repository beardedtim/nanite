import { UiProvider } from "@nanite/components";
import type { Passage, PassageRef, PassageState } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { PassagePanel } from "./PassagePanel";
import {
  type PassagePanelActions,
  PassagePanelActionsContext,
  PassagePanelContext,
  type PassagePanelContract,
} from "./PassagePanelContext";

/** What the PassagePanel asked its parent to do, in order. */
type PanelCall = "retry" | "close";

const ref: PassageRef = { collectionId: "ccel", id: "p1" };

const passage: Passage = {
  ref,
  title: "On Unceasing Prayer",
  summary: "Prayer without ceasing.",
  details: [
    { label: "By", value: "John Cassian" },
    { label: "In", value: "Conferences" },
    { label: "Era", value: "Nicene" },
    { label: "Tradition", value: "Desert" },
  ],
  text: "The mind should **cling** to this formula.\n\nA second paragraph.",
  source: "NPNF2 vol. 11, tr. Edgar C. S. Gibson",
};

/** The PassagePanel with its parent faked one level up; calls are recorded. */
async function renderPassagePanel(
  state: PassageState,
  headingLevel: 2 | 3 = 2,
  collectionLabel: string | null = null,
) {
  const calls: PanelCall[] = [];
  const contract: PassagePanelContract = {
    passage: state,
    collectionLabel,
  };
  const actions: PassagePanelActions = {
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
        <PassagePanelActionsContext value={actions}>
          <PassagePanel headingLevel={headingLevel} />
        </PassagePanelActionsContext>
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

  it("shows only the details the Passage has", async () => {
    const { screen } = await renderPassagePanel({
      state: "open",
      passage: {
        ...passage,
        details: [{ label: "Translation", value: "KJV" }],
      },
    });

    await expect
      .element(screen.getByText("KJV", { exact: true }))
      .toBeVisible();
  });

  it("names the Passage's Collection when the Search covers several", async () => {
    const { screen } = await renderPassagePanel(
      { state: "open", passage },
      2,
      "Writings",
    );

    await expect
      .element(
        screen.getByText(
          "Writings · John Cassian · Conferences · Nicene · Desert",
          { exact: true },
        ),
      )
      .toBeVisible();
  });

  it("takes focus when a Passage opens", async () => {
    const { screen } = await renderPassagePanel({ state: "loading", ref });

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
      ref,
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
      ref,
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
      ref,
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

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(
        <UiProvider>
          <PassagePanelContext
            value={{
              passage: { state: "open", passage },
              collectionLabel: null,
            }}
          >
            <PassagePanel headingLevel={2} />
          </PassagePanelContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "usePassagePanelActions must be used inside a <PassagePanelActionsContext> provider",
    );
  });
});
