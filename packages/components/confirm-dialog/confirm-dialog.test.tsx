import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { UiProvider } from "../ui-provider/UiProvider";
import { ConfirmDialog, type ConfirmDialogProps } from "./ConfirmDialog";

/** Records which way the user answered. */
function recordAnswers() {
  const answers: ("confirm" | "cancel")[] = [];
  const props: ConfirmDialogProps = {
    open: true,
    title: "Delete note?",
    description: "This cannot be undone.",
    confirmLabel: "Delete",
    onConfirm: () => {
      answers.push("confirm");
    },
    onCancel: () => {
      answers.push("cancel");
    },
  };
  return { answers, props };
}

function dialogFor(props: ConfirmDialogProps) {
  return (
    <UiProvider>
      <ConfirmDialog {...props} />
    </UiProvider>
  );
}

// Chakra portals the dialog into document.body, outside the render container.
const dialog = page.getByRole("alertdialog", { name: "Delete note?" });

describe("ConfirmDialog", () => {
  it("asks the question when open", async () => {
    const { props } = recordAnswers();
    await render(dialogFor(props));

    await expect.element(dialog).toBeVisible();
    await expect
      .element(dialog)
      .toHaveAccessibleDescription("This cannot be undone.");
    await expect
      .element(dialog.getByRole("button", { name: "Cancel" }))
      .toHaveFocus();
  });

  it("shows nothing when closed", async () => {
    const { props } = recordAnswers();
    await render(dialogFor({ ...props, open: false }));

    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("calls onConfirm when the user confirms", async () => {
    const { answers, props } = recordAnswers();
    await render(dialogFor(props));

    await dialog.getByRole("button", { name: "Delete" }).click();

    expect(answers).toStrictEqual(["confirm"]);
  });

  it("calls onCancel when the user cancels", async () => {
    const { answers, props } = recordAnswers();
    await render(dialogFor({ ...props, cancelLabel: "Keep it" }));

    await dialog.getByRole("button", { name: "Keep it" }).click();

    expect(answers).toStrictEqual(["cancel"]);
  });

  it("calls onCancel when the user presses Escape", async () => {
    const { answers, props } = recordAnswers();
    await render(dialogFor(props));
    await expect.element(dialog).toBeVisible();

    await userEvent.keyboard("{Escape}");

    await expect.poll(() => answers).toStrictEqual(["cancel"]);
  });

  it("closes when its parent closes it", async () => {
    const { props } = recordAnswers();
    const screen = await render(dialogFor(props));
    await expect.element(dialog).toBeVisible();

    await screen.rerender(dialogFor({ ...props, open: false }));

    await expect.element(dialog).not.toBeInTheDocument();
  });

  it("confirms once even if the user confirms again while it closes", async () => {
    const { answers, props } = recordAnswers();
    // Like a real parent, close the dialog as soon as the user confirms.
    const closeOnConfirm: ConfirmDialogProps = {
      ...props,
      onConfirm: () => {
        props.onConfirm();
        void screen.rerender(dialogFor({ ...closeOnConfirm, open: false }));
      },
    };
    const screen = await render(dialogFor(closeOnConfirm));
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect.poll(() => answers).toStrictEqual(["confirm"]);

    // The closing dialog ignores pointer clicks, but the confirm button keeps
    // focus, so a second key press still reaches it.
    await userEvent.keyboard("{Enter}");

    await expect.element(dialog).not.toBeInTheDocument();
    expect(answers).toStrictEqual(["confirm"]);
  });

  it("stays open when the user clicks outside it", async () => {
    const { answers, props } = recordAnswers();
    await render(dialogFor(props));
    await expect.element(dialog).toBeVisible();

    await page
      .elementLocator(document.body)
      .click({ position: { x: 5, y: 5 } });

    await expect.element(dialog).toBeVisible();
    expect(answers).toStrictEqual([]);
  });
});
