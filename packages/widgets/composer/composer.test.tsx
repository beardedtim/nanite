import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Composer } from "./Composer";
import {
  type ComposerActions,
  ComposerActionsContext,
  ComposerContext,
  type ComposerState,
} from "./ComposerContext";
import { type ComposerCall, FakeComposerParent } from "./FakeComposerParent";
import { stopGuardMs } from "./stopGuard";

/**
 * The Composer with its parent faked one level up. The actions record every
 * call into `calls`; `send` accepts the Message unless told not to.
 */
function composerWith(
  calls: ComposerCall[],
  state: ComposerState,
  accepts = true,
) {
  const actions: ComposerActions = {
    send: (text) => {
      calls.push(["send", text]);
      return accepts;
    },
    stop: () => {
      calls.push(["stop"]);
    },
  };
  return (
    <UiProvider>
      <ComposerContext value={{ state }}>
        <ComposerActionsContext value={actions}>
          <Composer />
        </ComposerActionsContext>
      </ComposerContext>
    </UiProvider>
  );
}

async function renderComposer(state: ComposerState = "ready", accepts = true) {
  const calls: ComposerCall[] = [];
  const screen = await render(composerWith(calls, state, accepts));
  return {
    calls,
    screen,
    message: screen.getByRole("textbox", { name: "Message" }),
    sendButton: screen.getByRole("button", { name: "Send" }),
    stopButton: screen.getByRole("button", { name: "Stop" }),
  };
}

function wait(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Presses Enter on `target` as an input method does to pick a character. */
function composingEnter(target: Element, init: KeyboardEventInit) {
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
      ...init,
    }),
  );
}

describe("Composer", () => {
  it("sends what the user typed and clears it", async () => {
    const { calls, message, sendButton } = await renderComposer();

    await message.fill("Hello, **Assistant**");
    await sendButton.click();

    expect(calls).toStrictEqual([["send", "Hello, **Assistant**"]]);
    await expect.element(message).toHaveValue("");
  });

  it("sends on Enter and adds a new line on Shift+Enter", async () => {
    const { calls, message } = await renderComposer();

    await message.click();
    await userEvent.keyboard("First line{Shift>}{Enter}{/Shift}second line");
    await expect.element(message).toHaveValue("First line\nsecond line");
    expect(calls).toStrictEqual([]);

    await userEvent.keyboard("{Enter}");

    expect(calls).toStrictEqual([["send", "First line\nsecond line"]]);
    await expect.element(message).toHaveValue("");
  });

  it("never sends blank text", async () => {
    const { calls, message, sendButton } = await renderComposer();
    await expect.element(sendButton).toHaveAttribute("aria-disabled", "true");

    await message.click();
    await userEvent.keyboard("  {Shift>}{Enter}{/Shift} {Enter}");
    // It stays clickable (and focusable); a click does nothing.
    await sendButton.click({ force: true });

    await expect.element(sendButton).toHaveAttribute("aria-disabled", "true");
    await expect.element(message).toHaveValue("  \n ");
    expect(calls).toStrictEqual([]);
  });

  it("offers Stop instead of Send while the Assistant is replying", async () => {
    const { calls, sendButton, stopButton } = await renderComposer("replying");

    await expect.element(sendButton).not.toBeInTheDocument();
    await stopButton.click();

    expect(calls).toStrictEqual([["stop"]]);
  });

  it("lets the user write the next Message during a Reply, and send it once it ends", async () => {
    const { calls, screen, message, sendButton } =
      await renderComposer("replying");

    await message.click();
    await userEvent.keyboard("Next question{Enter}");

    await expect.element(message).toHaveValue("Next question");
    expect(calls).toStrictEqual([]);

    await screen.rerender(composerWith(calls, "ready"));
    await expect.element(sendButton).not.toHaveAttribute("aria-disabled");
    await message.click();
    await userEvent.keyboard("{Enter}");

    expect(calls).toStrictEqual([["send", "Next question"]]);
  });

  it("keeps focus on the button when Send turns into Stop", async () => {
    const { calls, screen, message, stopButton } = await renderComposer();

    await message.fill("Hello");
    await screen.getByRole("button", { name: "Send" }).click();
    await screen.rerender(composerWith(calls, "replying"));

    await expect.element(stopButton).toHaveFocus();
  });

  it("keeps the text when the parent refuses the Message", async () => {
    const { calls, message, sendButton } = await renderComposer("ready", false);

    await message.fill("Hello");
    await sendButton.click();

    expect(calls).toStrictEqual([["send", "Hello"]]);
    await expect.element(message).toHaveValue("Hello");
  });

  it("doesn't send on the Enter that picks a character in an input method", async () => {
    const { calls, message } = await renderComposer();
    await message.fill("にほん");

    composingEnter(message.element(), { isComposing: true });
    // Safari sends that Enter after composition ends, with keyCode 229.
    composingEnter(message.element(), { keyCode: 229 });

    expect(calls).toStrictEqual([]);
    await message.click();
    await userEvent.keyboard("{Enter}");
    expect(calls).toStrictEqual([["send", "にほん"]]);
  });

  it("doesn't Stop the Reply when the user double-clicks Send", async () => {
    const calls: ComposerCall[] = [];
    const screen = await render(<FakeComposerParent calls={calls} />);

    await screen.getByRole("textbox", { name: "Message" }).fill("Hi");
    await screen.getByRole("button", { name: "Send" }).dblClick();

    const stop = screen.getByRole("button", { name: "Stop" });
    await expect.element(stop).toBeVisible();
    expect(calls).toStrictEqual([["send", "Hi"]]);
  });

  it("ignores a quick second click on Send, then Stops on a later click", async () => {
    const calls: ComposerCall[] = [];
    const screen = await render(<FakeComposerParent calls={calls} />);

    await screen.getByRole("textbox", { name: "Message" }).fill("Hi");
    const button = screen.getByRole("button", { name: "Send" });
    await button.click();
    await screen.getByRole("button", { name: "Stop" }).click();
    expect(calls).toStrictEqual([["send", "Hi"]]);

    await wait(stopGuardMs);
    await screen.getByRole("button", { name: "Stop" }).click();

    expect(calls).toStrictEqual([["send", "Hi"], ["stop"]]);
  });

  it("can't be written to in an Archived Conversation, and says why", async () => {
    const { calls, message, sendButton } = await renderComposer("archived");

    await expect.element(message).toBeDisabled();
    await expect.element(sendButton).toBeDisabled();
    await expect
      .element(message)
      .toHaveAccessibleDescription(
        "This Conversation is archived, so nothing can be sent.",
      );
    expect(calls).toStrictEqual([]);
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <Composer />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useComposer must be used inside a <ComposerContext> provider",
    );
  });

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(
        <UiProvider>
          <ComposerContext value={{ state: "ready" }}>
            <Composer />
          </ComposerContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useComposerActions must be used inside a <ComposerActionsContext> provider",
    );
  });
});
